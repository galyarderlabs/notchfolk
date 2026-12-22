// SPDX-License-Identifier: GPL-3.0-or-later
// Copyright (C) 2026 zickrian
// Copyright (C) 2026 Galyarder Labs

//! Platform-independent core of Notchfolk: no D-Bus, GTK or network, so every rule that decides
//! what the island shows can be unit tested in isolation.

pub mod app_usage;
pub mod battery;
pub mod calendar;
pub mod calories;
pub mod clipboard;
pub mod lrc;
pub mod pomodoro;
pub mod reminders;
pub mod shelf;
pub mod speech;
pub mod todo;
pub mod track;
pub mod vitals;
pub mod voice;
pub mod water;

#[cfg(test)]
mod property_tests {
    use super::*;

    fn next_u64(state: &mut u64) -> u64 {
        *state = state
            .wrapping_mul(6364136223846793005)
            .wrapping_add(1442695040888963407);
        *state
    }

    #[test]
    fn property_pomodoro_ticks_never_underflow_or_panic() {
        let mut rng = 0x151E_0001_u64;
        for _ in 0..200 {
            let work = ((next_u64(&mut rng) % 90) + 1) as u32;
            let short = ((next_u64(&mut rng) % 30) + 1) as u32;
            let long = ((next_u64(&mut rng) % 45) + 1) as u32;
            let rounds = ((next_u64(&mut rng) % 8) + 1) as u32;
            let auto_start_focus = (next_u64(&mut rng) & 1) == 1;
            let mut p = pomodoro::Pomodoro::new(pomodoro::PomodoroConfig {
                focus_minutes: work,
                short_break_minutes: short,
                long_break_minutes: long,
                sessions_before_long_break: rounds,
                auto_start_breaks: (next_u64(&mut rng) & 1) == 1,
                auto_start_focus,
                auto_focus_settled: true,
            });
            assert!(p.config().auto_focus_settled);
            assert_eq!(p.config().auto_start_focus, auto_start_focus);
            let mut now = 1_000_000_i64;
            p.start(now);
            for _ in 0..25 {
                let step = ((next_u64(&mut rng) % 600_000) + 1) as i64;
                now += step;
                let _ = p.tick(now);
                let view = p.view(now);
                assert!(view.remaining_ms >= 0);
            }
        }
    }
}
