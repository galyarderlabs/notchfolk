// SPDX-License-Identifier: GPL-3.0-or-later
// Copyright (C) 2026 zickrian
// Copyright (C) 2026 Galyarder Labs

//! Small JSON files under the user's data directory, one per feature.

use std::fs;
use std::io::{self, Write};
use std::marker::PhantomData;
use std::os::unix::fs::{DirBuilderExt, OpenOptionsExt, PermissionsExt};
use std::path::{Path, PathBuf};
use std::sync::atomic::{AtomicU64, Ordering};
use std::sync::{Arc, Mutex, MutexGuard, PoisonError, Weak};

use log::{debug, warn};
use serde::Serialize;
use serde::de::DeserializeOwned;

/// Every store's writer, for [`flush`] on the way out.
static WRITERS: Mutex<Vec<Weak<Writer>>> = Mutex::new(Vec::new());

/// One feature's JSON file, loaded once and saved in the background.
pub struct Store<T> {
    path: PathBuf,
    writer: Arc<Writer>,
    /// Set when the file exists but could not be read (e.g. permission
    /// denied). Saving would replace data we never saw, so it is skipped.
    read_only: bool,
    /// Set when the file was corrupt and moved aside: the loaded value is a
    /// fresh default, not what the user had.
    fell_back: bool,
    _value: PhantomData<T>,
}

impl<T: Serialize + DeserializeOwned + Default> Store<T> {
    /// A store at `~/.local/share/notchfolk/<name>.json`.
    pub fn new(name: &str) -> Self {
        Self::at(data_dir().join(format!("{name}.json")))
    }

    /// A store at any path; tests point it at a temporary folder.
    pub(crate) fn at(path: PathBuf) -> Self {
        let writer = Arc::new(Writer {
            path: path.clone(),
            pending: Mutex::default(),
            writing: Mutex::default(),
        });
        let mut writers = lock(&WRITERS);
        writers.retain(|writer| writer.strong_count() > 0);
        writers.push(Arc::downgrade(&writer));
        Self {
            path,
            writer,
            read_only: false,
            fell_back: false,
            _value: PhantomData,
        }
    }

    /// Loads the stored value, falling back to the default. A corrupt file is moved aside to
    /// `<name>.json.corrupt`; one that cannot be read or moved turns saving off until restart.
    pub fn load(&mut self) -> T {
        let bytes = match fs::read(&self.path) {
            Ok(bytes) => bytes,
            Err(err) if err.kind() == std::io::ErrorKind::NotFound => return T::default(),
            Err(err) => {
                warn!(
                    "could not read {}: {err}; changes will not be saved, so it is not overwritten",
                    self.path.display()
                );
                self.read_only = true;
                return T::default();
            }
        };
        serde_json::from_slice(&bytes).unwrap_or_else(|err| {
            let backup = corrupt_backup(&self.path);
            self.fell_back = true;
            match fs::rename(&self.path, &backup) {
                Ok(()) => warn!(
                    "{} is invalid ({err}); moved to {}",
                    self.path.display(),
                    backup.display()
                ),
                Err(rename_err) => {
                    warn!(
                        "{} is invalid ({err}) and could not be moved aside ({rename_err}); \
                         changes will not be saved, so it is not overwritten",
                        self.path.display()
                    );
                    self.read_only = true;
                }
            }
            T::default()
        })
    }

    /// Whether the value stands in for unreadable or corrupt data, so files it no longer
    /// mentions may still belong to the user's real data.
    pub fn lost_track(&self) -> bool {
        self.read_only || self.fell_back
    }

    /// Saves atomically, so a crash mid-write never leaves a truncated file. The disk work runs on a
    /// blocking thread; saves made meanwhile are merged into the newest, which always lands last.
    pub fn save(&self, value: &T) {
        let Some(waiting) = self.queue(value) else {
            return;
        };
        match tokio::runtime::Handle::try_current() {
            Ok(runtime) if !waiting => {
                let writer = self.writer.clone();
                runtime.spawn_blocking(move || writer.write());
            }
            Ok(_) => {}
            Err(_) => self.writer.write(),
        }
    }

    /// Saves before returning, for a file another `Store` of it may read or delete right after.
    pub fn save_now(&self, value: &T) {
        if self.queue(value).is_some() {
            self.writer.write();
        }
    }

    /// Replace the saved value and supersede writes queued by the previous state.
    ///
    /// Exclusive access prevents save/queue from racing the restore. Only the
    /// background writer can still run; its writing lock orders the disk writes.
    /// Pending bytes necessarily belong to the pre-restore state, so a successful
    /// restore invalidates them. On failure, the previous pending save is kept.
    pub(crate) fn restore(&mut self, value: &T) -> zbus::fdo::Result<()> {
        let error = || zbus::fdo::Error::Failed("Could not save the restored data.".into());
        if self.read_only {
            return Err(error());
        }
        let bytes = serde_json::to_vec(value).map_err(|_| error())?;
        let _writing = lock(&self.writer.writing);
        write_atomic(&self.path, &bytes).map_err(|_| error())?;
        lock(&self.writer.pending).take();
        Ok(())
    }

    /// Hands `value` to the writer; whether a write was already waiting, `None` if not to be saved.
    fn queue(&self, value: &T) -> Option<bool> {
        if self.read_only {
            debug!("not saving {}: it could not be loaded", self.path.display());
            return None;
        }
        let mut bytes = match serde_json::to_vec(value) {
            Ok(bytes) => bytes,
            Err(err) => {
                warn!("could not save {}: {err}", self.path.display());
                return None;
            }
        };
        bytes.push(b'\n');
        // A write already waiting takes these bytes instead of its own.
        Some(lock(&self.writer.pending).replace(bytes).is_some())
    }
}

impl<T> Store<T> {
    /// Deletes the file, and any save still waiting to be written: what it held is gone for good.
    pub fn remove(&self) {
        let _writing = lock(&self.writer.writing);
        lock(&self.writer.pending).take();
        match fs::remove_file(&self.path) {
            Ok(()) => {}
            Err(err) if err.kind() == io::ErrorKind::NotFound => {}
            Err(err) => warn!("could not delete {}: {err}", self.path.display()),
        }
    }
}

/// Writes a store's file, one write at a time.
struct Writer {
    path: PathBuf,
    /// The newest value not yet taken for writing.
    pending: Mutex<Option<Vec<u8>>>,
    /// Held from taking a value until it is written, so writes land in the order they were taken.
    writing: Mutex<()>,
}

impl Writer {
    /// Writes the newest pending value, if any; a failure is logged and the value dropped.
    fn write(&self) {
        let _writing = lock(&self.writing);
        let Some(bytes) = lock(&self.pending).take() else {
            return;
        };
        if let Err(err) = write_atomic(&self.path, &bytes) {
            warn!("could not save {}: {err}", self.path.display());
        }
    }
}

/// Writes every save still waiting, before notchfolkd exits.
pub fn flush() {
    let writers: Vec<Arc<Writer>> = lock(&WRITERS).iter().filter_map(Weak::upgrade).collect();
    for writer in writers {
        writer.write();
    }
}

/// Locks even a poisoned mutex: a panic elsewhere shouldn't stop saving.
fn lock<T>(mutex: &Mutex<T>) -> MutexGuard<'_, T> {
    mutex.lock().unwrap_or_else(PoisonError::into_inner)
}

/// Creates `dir` (and its parents) readable by the user alone: the clipboard
/// history can hold things worth keeping private.
pub fn create_private_dir(dir: &Path) -> io::Result<()> {
    fs::DirBuilder::new()
        .recursive(true)
        .mode(0o700)
        .create(dir)?;
    // Created by an older version with the default mode.
    fs::set_permissions(dir, fs::Permissions::from_mode(0o700))
}

/// Writes a file only the user can read.
pub fn write_private(path: &Path, bytes: &[u8]) -> io::Result<()> {
    private_file(path)?.write_all(bytes)
}

pub fn settle_clock_date_default() {
    if let Err(err) = settle_clock_date_default_at(&data_dir()) {
        warn!("could not record the clock-date default: {err}");
    }
}

fn fresh_staging(dir: &Path) -> io::Result<bool> {
    if !dir.exists() {
        return Ok(false);
    }
    if !fs::symlink_metadata(dir)?.file_type().is_dir() {
        return Ok(false);
    }
    let marker = dir.join("clock-date-default");
    if marker.exists()
        && (!fs::symlink_metadata(&marker)?.file_type().is_file()
            || fs::read(&marker)?.as_slice() != b"false\n")
    {
        return Ok(false);
    }
    for entry in fs::read_dir(dir)? {
        let name = entry?.file_name();
        if name != "clock-date-default"
            && !name
                .to_string_lossy()
                .starts_with(".clock-date-default.new.")
        {
            return Ok(false);
        }
    }
    Ok(true)
}

fn settle_clock_date_default_at(dir: &Path) -> io::Result<()> {
    let marker = dir.join("clock-date-default");
    let staging = dir.with_file_name(".notchfolk-clock-date");
    let cleanup = || -> io::Result<()> {
        if fresh_staging(&staging)? {
            fs::remove_dir_all(&staging)?;
        }
        Ok(())
    };
    if marker.exists() {
        cleanup()?;
        return create_private_dir(dir);
    }
    if staging.exists() {
        if !fresh_staging(&staging)? {
            return Err(io::Error::new(
                io::ErrorKind::InvalidData,
                "invalid clock-date staging directory",
            ));
        }
        create_private_dir(dir)?;
        write_atomic(&marker, b"false\n")?;
        cleanup()?;
        return create_private_dir(dir);
    }
    if dir.exists() {
        create_private_dir(dir)?;
        return write_atomic(&marker, b"true\n");
    }
    (|| -> io::Result<()> {
        create_private_dir(&staging)?;
        write_private(&staging.join("clock-date-default"), b"false\n")?;
        fs::rename(&staging, dir)?;
        Ok(())
    })()
}

/// Opens for writing with mode 0600, truncating.
fn private_file(path: &Path) -> io::Result<fs::File> {
    fs::OpenOptions::new()
        .write(true)
        .create(true)
        .truncate(true)
        .mode(0o600)
        .open(path)
}

/// Temp file, fsync, rename: a crash leaves the old file or the new one, never half of one.
fn write_atomic(path: &Path, bytes: &[u8]) -> io::Result<()> {
    if let Some(parent) = path.parent() {
        create_private_dir(parent)?;
    }
    replace_file(path, bytes, true)
}

/// Publishes a complete file at once. Disposable cache entries can skip flushing to disk.
pub(crate) fn replace_file(path: &Path, bytes: &[u8], durable: bool) -> io::Result<()> {
    static TEMP_ID: AtomicU64 = AtomicU64::new(0);
    // Give each writer its own file, even if a stale temp file exists from a previous process.
    let (temp, mut file) = loop {
        let temp = path.with_extension(format!(
            "tmp.{}.{}",
            std::process::id(),
            TEMP_ID.fetch_add(1, Ordering::Relaxed)
        ));
        match fs::OpenOptions::new()
            .write(true)
            .create_new(true)
            .mode(0o600)
            .open(&temp)
        {
            Ok(file) => break (temp, file),
            Err(err) if err.kind() == io::ErrorKind::AlreadyExists => continue,
            Err(err) => return Err(err),
        }
    };
    let written =
        file.write_all(bytes)
            .and_then(|()| if durable { file.sync_all() } else { Ok(()) });
    drop(file);
    if let Err(err) = written.and_then(|()| fs::rename(&temp, path)) {
        if let Err(cleanup_err) = fs::remove_file(&temp)
            && cleanup_err.kind() != io::ErrorKind::NotFound
        {
            warn!(
                "could not remove temporary store file {}: {cleanup_err}",
                temp.display()
            );
        }
        return Err(err);
    }
    // Flush the rename itself too, so the new file survives a power cut.
    if durable && let Some(parent) = path.parent() {
        fs::File::open(parent)?.sync_all()?;
    }
    Ok(())
}

/// Where a corrupt `<name>.json` is moved aside: `<name>.json.corrupt`, or with a number when that is taken, so a
/// file kept aside earlier is never overwritten (the last of `MAX_CORRUPT` is, once all are taken).
fn corrupt_backup(path: &Path) -> PathBuf {
    const MAX_CORRUPT: usize = 10;
    (1..=MAX_CORRUPT)
        .map(|n| match n {
            1 => path.with_extension("json.corrupt"),
            n => path.with_extension(format!("json.corrupt.{n}")),
        })
        .find(|backup| !backup.exists())
        .unwrap_or_else(|| path.with_extension(format!("json.corrupt.{MAX_CORRUPT}")))
}

/// Notchfolk's data folder, `~/.local/share/notchfolk` by default.
pub fn data_dir() -> PathBuf {
    dirs::data_dir()
        .unwrap_or_else(std::env::temp_dir)
        .join("notchfolk")
}

/// Notchfolk's cache folder (`~/.cache/notchfolk`), for what can be fetched again.
pub fn cache_dir() -> PathBuf {
    dirs::cache_dir()
        .unwrap_or_else(std::env::temp_dir)
        .join("notchfolk")
}

/// Keeps the `keep` newest files in `dir` and deletes the rest (cover art and lyrics, one per song, would
/// otherwise pile up). Never follows links, and leaves folders alone.
pub fn prune_newest(dir: &Path, keep: usize) {
    let Ok(entries) = fs::read_dir(dir) else {
        return;
    };
    let mut files: Vec<(std::time::SystemTime, PathBuf)> = entries
        .flatten()
        .filter(|entry| entry.file_type().is_ok_and(|kind| kind.is_file()))
        .filter_map(|entry| Some((entry.metadata().ok()?.modified().ok()?, entry.path())))
        .collect();
    if files.len() <= keep {
        return;
    }
    files.sort_by_key(|(modified, _)| std::cmp::Reverse(*modified));
    for (_, path) in files.into_iter().skip(keep) {
        fs::remove_file(path).ok();
    }
}

#[cfg(test)]
mod tests {
    use std::os::unix::fs::PermissionsExt;

    use super::*;

    #[test]
    fn keeps_only_the_newest_files() {
        let dir = std::env::temp_dir().join(format!("notchfolk-prune-{}", std::process::id()));
        fs::create_dir_all(dir.join("folder")).unwrap();
        for i in 0..5 {
            fs::write(dir.join(format!("{i}")), "x").unwrap();
            // Distinct times, oldest first.
            let at = std::time::SystemTime::UNIX_EPOCH + std::time::Duration::from_secs(1_000 + i);
            fs::File::options()
                .write(true)
                .open(dir.join(format!("{i}")))
                .unwrap()
                .set_modified(at)
                .unwrap();
        }
        prune_newest(&dir, 2);
        let mut left: Vec<String> = fs::read_dir(&dir)
            .unwrap()
            .flatten()
            .map(|e| e.file_name().to_string_lossy().into_owned())
            .collect();
        left.sort();
        assert_eq!(left, ["3", "4", "folder"]);
        fs::remove_dir_all(dir).unwrap();
    }

    /// A fresh, empty directory for one test.
    fn scratch(name: &str) -> PathBuf {
        let dir =
            std::env::temp_dir().join(format!("notchfolk-store-{}-{name}", std::process::id()));
        let _ = fs::remove_dir_all(&dir);
        fs::create_dir_all(&dir).unwrap();
        dir
    }

    #[test]
    fn restore_supersedes_queued_pre_restore_save() {
        let dir = scratch("restore-queued");
        let path = dir.join("list.json");
        let mut store = Store::<Vec<u32>>::at(path);
        assert_eq!(store.queue(&vec![1]), Some(false));
        store.restore(&vec![2]).unwrap();
        // The already-scheduled writer must not resurrect the previous state.
        store.writer.write();
        assert_eq!(store.load(), [2]);
        store.save_now(&vec![3]);
        assert_eq!(store.load(), [3]);
        fs::remove_dir_all(dir).unwrap();
    }

    #[test]
    fn restore_orders_against_background_write() {
        use std::sync::Barrier;
        let dir = scratch("restore-concurrent");
        let path = dir.join("list.json");
        let mut store = Store::<Vec<u32>>::at(path);
        assert_eq!(store.queue(&vec![1]), Some(false));
        let writer = Arc::clone(&store.writer);
        let ready = Arc::new(Barrier::new(2));
        let thread_ready = Arc::clone(&ready);
        let worker = std::thread::spawn(move || {
            thread_ready.wait();
            writer.write();
        });
        ready.wait();
        store.restore(&vec![2]).unwrap();
        worker.join().unwrap();
        assert_eq!(store.load(), [2]);
        fs::remove_dir_all(dir).unwrap();
    }

    #[test]
    fn failed_restore_keeps_pre_restore_save() {
        let dir = scratch("restore-failure");
        let path = dir.join("list.json");
        let mut store = Store::<Vec<u32>>::at(path.clone());
        assert_eq!(store.queue(&vec![1]), Some(false));
        // A directory where the file belongs makes the rename fail, whatever temp name the write chose.
        fs::create_dir(&path).unwrap();
        for _ in 0..2 {
            assert!(store.restore(&vec![2]).is_err());
        }
        let entries = fs::read_dir(&dir)
            .unwrap()
            .map(|entry| entry.unwrap().path())
            .collect::<Vec<_>>();
        assert_eq!(
            entries.as_slice(),
            std::slice::from_ref(&path),
            "failed saves left temporary files"
        );
        fs::remove_dir(&path).unwrap();
        store.writer.write();
        assert_eq!(store.load(), [1]);
        fs::remove_dir_all(dir).unwrap();
    }

    #[test]
    fn failed_cache_publish_leaves_no_temporary_file() {
        let dir = scratch("cache-publish-failure");
        let destination = dir.join("cover");
        fs::create_dir(&destination).unwrap();
        assert!(replace_file(&destination, b"cover image", false).is_err());
        let entries = fs::read_dir(&dir)
            .unwrap()
            .map(|entry| entry.unwrap().path())
            .collect::<Vec<_>>();
        assert_eq!(entries.as_slice(), std::slice::from_ref(&destination));
        fs::remove_dir_all(dir).unwrap();
    }

    #[test]
    fn corrupt_files_are_moved_aside() {
        let dir = scratch("corrupt");
        let path = dir.join("list.json");
        fs::write(&path, "{ not json").unwrap();

        let mut store = Store::<Vec<u32>>::at(path.clone());
        assert_eq!(store.load(), Vec::<u32>::new());
        assert_eq!(
            fs::read_to_string(dir.join("list.json.corrupt")).unwrap(),
            "{ not json"
        );
        store.save(&vec![1]);
        assert_eq!(store.load(), [1]);
        fs::remove_dir_all(dir).unwrap();
    }

    #[test]
    fn a_second_corrupt_file_keeps_the_first_aside() {
        let dir = scratch("corrupt-again");
        let path = dir.join("list.json");
        fs::write(dir.join("list.json.corrupt"), "{ the first").unwrap();
        fs::write(&path, "{ the second").unwrap();

        assert_eq!(Store::<Vec<u32>>::at(path).load(), Vec::<u32>::new());
        assert_eq!(
            fs::read_to_string(dir.join("list.json.corrupt")).unwrap(),
            "{ the first"
        );
        assert_eq!(
            fs::read_to_string(dir.join("list.json.corrupt.2")).unwrap(),
            "{ the second"
        );
        fs::remove_dir_all(dir).unwrap();
    }

    #[test]
    fn reads_the_pretty_files_older_versions_wrote() {
        let dir = scratch("pretty");
        let path = dir.join("list.json");
        fs::write(&path, "[\n  1,\n  2\n]\n").unwrap();
        let mut store = Store::<Vec<u32>>::at(path.clone());
        assert_eq!(store.load(), [1, 2]);
        store.save(&vec![3, 4]);
        assert_eq!(fs::read_to_string(&path).unwrap(), "[3,4]\n");
        fs::remove_dir_all(dir).unwrap();
    }

    #[tokio::test]
    async fn the_last_save_lands_last() {
        let dir = scratch("latest");
        let path = dir.join("list.json");
        let store = Store::<Vec<u32>>::at(path.clone());
        for i in 0..50 {
            store.save(&vec![i]);
            if i % 7 == 0 {
                tokio::task::yield_now().await;
            }
        }
        // As notchfolkd does on the way out: whatever still waits is written now.
        flush();
        assert_eq!(fs::read_to_string(&path).unwrap(), "[49]\n");
        // Nothing written later puts an older value back.
        tokio::time::sleep(std::time::Duration::from_millis(100)).await;
        assert_eq!(fs::read_to_string(&path).unwrap(), "[49]\n");
        fs::remove_dir_all(dir).unwrap();
    }

    #[test]
    fn unreadable_files_are_never_overwritten() {
        let dir = scratch("unreadable");
        let path = dir.join("list.json");
        fs::write(&path, "[1, 2]").unwrap();
        fs::set_permissions(&path, fs::Permissions::from_mode(0o200)).unwrap();
        // Root reads anything, so there is nothing to test then.
        if fs::read(&path).is_ok() {
            fs::remove_dir_all(dir).unwrap();
            return;
        }

        let mut store = Store::<Vec<u32>>::at(path.clone());
        assert_eq!(store.load(), Vec::<u32>::new());
        store.save(&vec![3]);
        fs::set_permissions(&path, fs::Permissions::from_mode(0o600)).unwrap();
        assert_eq!(fs::read_to_string(&path).unwrap(), "[1, 2]");
        fs::remove_dir_all(dir).unwrap();
    }

    #[test]
    fn clock_date_default_distinguishes_fresh_and_existing_data() {
        let root = scratch("clock-date-fresh-upgrade");
        let fresh = root.join("fresh");
        settle_clock_date_default_at(&fresh).unwrap();
        assert_eq!(
            fs::read_to_string(fresh.join("clock-date-default")).unwrap(),
            "false\n"
        );
        assert_eq!(
            fs::metadata(&fresh).unwrap().permissions().mode() & 0o777,
            0o700
        );
        assert_eq!(
            fs::metadata(fresh.join("clock-date-default"))
                .unwrap()
                .permissions()
                .mode()
                & 0o777,
            0o600
        );

        let upgrade = root.join("upgrade");
        fs::create_dir(&upgrade).unwrap();
        settle_clock_date_default_at(&upgrade).unwrap();
        assert_eq!(
            fs::read_to_string(upgrade.join("clock-date-default")).unwrap(),
            "true\n"
        );
        fs::remove_dir_all(root).unwrap();
    }

    #[test]
    fn clock_date_default_is_never_rewritten() {
        let dir = scratch("clock-date-write-once");
        let path = dir.join("clock-date-default");
        fs::write(&path, "false\n").unwrap();
        settle_clock_date_default_at(&dir).unwrap();
        assert_eq!(fs::read_to_string(&path).unwrap(), "false\n");
        fs::write(&path, "settled\n").unwrap();
        settle_clock_date_default_at(&dir).unwrap();
        assert_eq!(fs::read_to_string(&path).unwrap(), "settled\n");
        fs::remove_dir_all(dir).unwrap();
    }

    #[test]
    fn clock_date_staging_retry_preserves_fresh_intent() {
        let root = scratch("clock-date-staging-retry");
        let dir = root.join("notchfolk");
        let staging = dir.with_file_name(".notchfolk-clock-date");
        fs::create_dir(&staging).unwrap();
        fs::write(staging.join("clock-date-default"), "false\n").unwrap();
        fs::create_dir(&dir).unwrap();
        settle_clock_date_default_at(&dir).unwrap();
        assert_eq!(
            fs::read_to_string(dir.join("clock-date-default")).unwrap(),
            "false\n"
        );
        assert!(!staging.exists());
        fs::remove_dir_all(root).unwrap();
    }

    #[test]
    fn clock_date_cleanup_preserves_unrelated_staging_directories() {
        let root = scratch("clock-date-cleanup-guard");
        let dir = root.join("notchfolk");
        fs::create_dir(&dir).unwrap();
        fs::write(dir.join("clock-date-default"), "settled\n").unwrap();
        let fixed = dir.with_file_name(".notchfolk-clock-date");
        let versioned = dir.with_file_name(format!(".notchfolk-clock-date-{}", std::process::id()));
        for staging in [&fixed, &versioned] {
            fs::create_dir(staging).unwrap();
            fs::write(staging.join("keep"), "do not delete").unwrap();
        }
        settle_clock_date_default_at(&dir).unwrap();
        for staging in [&fixed, &versioned] {
            assert_eq!(
                fs::read_to_string(staging.join("keep")).unwrap(),
                "do not delete"
            );
        }
        fs::remove_dir_all(root).unwrap();
    }

    #[test]
    fn clock_date_invalid_staging_is_an_error_and_is_not_published() {
        let root = scratch("clock-date-invalid-staging");
        let dir = root.join("notchfolk");
        fs::create_dir(&dir).unwrap();
        let fixed = dir.with_file_name(".notchfolk-clock-date");
        let versioned = dir.with_file_name(format!(".notchfolk-clock-date-{}", std::process::id()));
        for staging in [&fixed, &versioned] {
            fs::create_dir(staging).unwrap();
            fs::write(staging.join("keep"), "do not delete").unwrap();
        }
        assert!(settle_clock_date_default_at(&dir).is_err());
        assert!(!dir.join("clock-date-default").exists());
        for staging in [&fixed, &versioned] {
            assert_eq!(
                fs::read_to_string(staging.join("keep")).unwrap(),
                "do not delete"
            );
        }
        fs::remove_dir_all(root).unwrap();
    }

    #[test]
    fn clock_date_failed_fresh_settlement_can_retry_without_becoming_an_upgrade() {
        let root = scratch("clock-date-retry");
        let parent = root.join("parent");
        let dir = parent.join("notchfolk");
        fs::write(&parent, "not a directory").unwrap();
        assert!(settle_clock_date_default_at(&dir).is_err());
        assert!(!dir.exists());
        fs::remove_file(&parent).unwrap();
        settle_clock_date_default_at(&dir).unwrap();
        assert_eq!(
            fs::read_to_string(dir.join("clock-date-default")).unwrap(),
            "false\n"
        );
        fs::remove_dir_all(root).unwrap();
    }
}
