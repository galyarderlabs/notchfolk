// SPDX-License-Identifier: GPL-3.0-or-later

use std::collections::HashSet;

use serde::{Serialize, de::DeserializeOwned};
use serde_json::Value;
use zbus::fdo;

const MAX_BYTES: usize = 4 * 1024 * 1024;
const MAX_ID: u64 = (1 << 53) - 1;

fn invalid() -> fdo::Error {
    fdo::Error::InvalidArgs("This backup contains invalid NotchFolk data.".into())
}

fn serialize<T: Serialize>(value: &T) -> fdo::Result<Value> {
    serde_json::to_value(value)
        .map_err(|_| fdo::Error::Failed("Could not read backup data.".into()))
}

// Pending external calendar writes are tied to the originating account.
fn own_calendar(value: &mut Value, category: &str) {
    if category == "calendar"
        && let Some(events) = value.get_mut("events").and_then(Value::as_array_mut)
    {
        for event in events {
            if let Some(fields) = event.as_object_mut() {
                fields.remove("send");
            }
        }
    }
}

pub fn export<T: Serialize>(value: &T, category: &str) -> fdo::Result<String> {
    let mut value = serialize(value)?;
    own_calendar(&mut value, category);
    let text = value.to_string();
    if text.len() > MAX_BYTES {
        return Err(fdo::Error::Failed(
            "This category is too large to back up.".into(),
        ));
    }
    Ok(text)
}

pub fn decode<T: Serialize + DeserializeOwned>(text: &str, category: &str) -> fdo::Result<T> {
    if text.len() > MAX_BYTES {
        return Err(invalid());
    }
    let mut input: Value = serde_json::from_str(text).map_err(|_| invalid())?;
    own_calendar(&mut input, category);
    let data: T = serde_json::from_value(input).map_err(|_| invalid())?;
    let value = serialize(&data)?;
    let next_id = value["next_id"]
        .as_u64()
        .filter(|id| *id < MAX_ID)
        .ok_or_else(invalid)?;
    let arrays = match category {
        "tasks" => &[("items", usize::MAX)][..],
        "reminders" => &[
            ("items", notchfolk_core::reminders::CAPACITY),
            ("history", notchfolk_core::reminders::HISTORY_CAPACITY),
        ],
        "calendar" => &[("events", notchfolk_core::calendar::CAPACITY)],
        "calories" => &[("entries", notchfolk_core::calories::CAPACITY)],
        "water" => &[("entries", notchfolk_core::water::CAPACITY)],
        _ => return Err(invalid()),
    };
    let mut ids = HashSet::new();
    for (name, limit) in arrays {
        let rows = value[*name].as_array().ok_or_else(invalid)?;
        if rows.len() > *limit
            || rows.iter().any(|row| {
                !row["id"]
                    .as_u64()
                    .is_some_and(|id| id > 0 && id <= next_id && ids.insert(id))
                    || !valid_row(row, category)
            })
        {
            return Err(invalid());
        }
    }
    Ok(data)
}

fn valid_row(row: &Value, category: &str) -> bool {
    let text = |key: &str, max: usize| {
        row[key].as_str().is_some_and(|text| {
            !text.trim().is_empty() && text.chars().count() <= max && !text.contains('\0')
        })
    };
    match category {
        "tasks" => text("title", usize::MAX),
        "reminders" => text("text", usize::MAX),
        "calendar" => {
            text("title", 200)
                && row["date"]
                    .as_str()
                    .is_some_and(|date| chrono::NaiveDate::parse_from_str(date, "%Y-%m-%d").is_ok())
                && ["start", "end"].into_iter().all(|key| {
                    row[key].is_null()
                        || row[key].as_str().is_some_and(|time| {
                            chrono::NaiveTime::parse_from_str(time, "%H:%M").is_ok()
                        })
                })
        }
        "calories" => {
            text("food", 200)
                && row["calories"]
                    .as_u64()
                    .is_some_and(|value| value <= 100_000)
        }
        "water" => row["amount_ml"].as_u64().is_some_and(|value| {
            (u64::from(notchfolk_core::water::MIN_DRINK_ML)
                ..=u64::from(notchfolk_core::water::MAX_DRINK_ML))
                .contains(&value)
        }),
        _ => false,
    }
}

#[cfg(test)]
mod tests {
    use super::*;
    use notchfolk_core::{calendar::Calendar, todo::TodoList};

    #[test]
    fn calendar_backup_keeps_local_events_without_external_writes() {
        let data = r#"{"next_id":1,"events":[{"id":1,"title":"Dentist","date":"2026-12-31",
            "start":"09:00","end":null,"send":{"calendar":"foreign","uid":"event"}}]}"#;
        let calendar: Calendar = decode(data, "calendar").unwrap();
        assert_eq!(calendar.events()[0].title, "Dentist");
        assert!(calendar.events()[0].send.is_none());
        let original: Calendar = serde_json::from_str(data).unwrap();
        assert!(!export(&original, "calendar").unwrap().contains("foreign"));
    }

    #[test]
    fn rejects_invalid_task_ids_and_malformed_data() {
        assert!(decode::<TodoList>("{}", "tasks").is_err());
        assert!(
            decode::<TodoList>(
                r#"{"next_id":1,"items":[{"id":2,"title":"Read","done":false}]}"#,
                "tasks"
            )
            .is_err()
        );
        assert!(decode::<TodoList>(r#"{"next_id":9007199254740991,"items":[]}"#, "tasks").is_err());
    }
}
