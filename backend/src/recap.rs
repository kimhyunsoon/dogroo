// 한 해 리캡 집계. DB 에서 읽은 행을 받아 셈만 한다(시험하기 쉽게)
use std::collections::{HashMap, HashSet};

use chrono::{Datelike, NaiveDate};
use serde_json::{Value, json};

pub struct Watering {
    pub date: String,
    pub plant_id: i64,
    pub group: String,
}

pub struct Plant {
    pub id: i64,
    pub name: String,
    pub started_at: Option<String>,
    pub archived_on: Option<String>,
    pub photo: Option<String>,
}

pub struct Repot {
    pub date: String,
    pub plant_id: i64,
}

const WEEKDAYS: [&str; 7] = ["일", "월", "화", "수", "목", "금", "토"];

fn day(s: &str) -> Option<NaiveDate> {
    NaiveDate::parse_from_str(s.get(..10)?, "%Y-%m-%d").ok()
}

/// 많은 순, 같으면 먼저 나온 순
fn ranked<K: Clone + Eq + std::hash::Hash>(items: impl Iterator<Item = K>) -> Vec<(K, usize)> {
    let mut order: Vec<K> = Vec::new();
    let mut count: HashMap<K, usize> = HashMap::new();
    for k in items {
        let c = count.entry(k.clone()).or_insert(0);
        if *c == 0 {
            order.push(k);
        }
        *c += 1;
    }
    let mut out: Vec<(K, usize)> = order
        .into_iter()
        .map(|k| {
            let c = count[&k];
            (k, c)
        })
        .collect();
    out.sort_by_key(|a| std::cmp::Reverse(a.1));
    out
}

/// 가장 길게 이어진 날들과 가장 길게 쉰 날들(사이의 빈 날 수)
pub fn streak_and_gap(dates: &[NaiveDate]) -> (Value, Value) {
    let mut ds: Vec<NaiveDate> = dates.to_vec();
    ds.sort();
    ds.dedup();
    let Some(&first) = ds.first() else {
        return (Value::Null, Value::Null);
    };
    let (mut best, mut best_from, mut best_to) = (1, first, first);
    let (mut cur, mut cur_from) = (1, first);
    let (mut gap, mut gap_from, mut gap_to) = (0, None, None);
    for w in ds.windows(2) {
        let between = (w[1] - w[0]).num_days();
        if between == 1 {
            cur += 1;
        } else {
            if between - 1 > gap {
                gap = between - 1;
                gap_from = Some(w[0]);
                gap_to = Some(w[1]);
            }
            cur = 1;
            cur_from = w[1];
        }
        if cur > best {
            best = cur;
            best_from = cur_from;
            best_to = w[1];
        }
    }
    let s = |d: Option<NaiveDate>| d.map(|d| d.to_string());
    (
        json!({ "days": best, "from": best_from.to_string(), "to": best_to.to_string() }),
        json!({ "days": gap, "from": s(gap_from), "to": s(gap_to) }),
    )
}

pub fn build(
    year: &str,
    waters: &[Watering],
    plants: &[Plant],
    repots: &[Repot],
    watered_ever: &HashSet<i64>,
) -> Value {
    let by_id: HashMap<i64, &Plant> = plants.iter().map(|p| (p.id, p)).collect();
    let photo = |id: i64| by_id.get(&id).and_then(|p| p.photo.clone());
    let in_year = |d: &Option<String>| d.as_deref().is_some_and(|d| d.starts_with(year));
    // 등록한 날 바로 보관하고 물 준 적이 없으면 잘못 등록한 것으로 본다
    let mistaken = |p: &Plant| match (&p.started_at, &p.archived_on) {
        (Some(s), Some(a)) => s.get(..10) == a.get(..10) && !watered_ever.contains(&p.id),
        _ => false,
    };

    let waters: Vec<&Watering> = waters.iter().filter(|w| w.date.starts_with(year)).collect();
    let dates: Vec<NaiveDate> = waters.iter().filter_map(|w| day(&w.date)).collect();
    let mut months = [0usize; 12];
    let mut weekdays = [0usize; 7];
    for d in &dates {
        months[d.month0() as usize] += 1;
        weekdays[d.weekday().num_days_from_sunday() as usize] += 1;
    }
    let by_day = ranked(waters.iter().map(|w| w.date.clone()));
    let top_day = by_day.first().map(|(d, c)| {
        let pics: Vec<Option<String>> = waters
            .iter()
            .filter(|w| &w.date == d)
            .map(|w| photo(w.plant_id))
            .take(12)
            .collect();
        let wd = day(d).map(|x| WEEKDAYS[x.weekday().num_days_from_sunday() as usize]);
        json!({ "date": d, "count": c, "wd": wd, "plants": pics })
    });
    let groups: Vec<Value> = ranked(waters.iter().map(|w| w.group.clone()))
        .into_iter()
        .take(5)
        .map(|(name, count)| json!({ "name": name, "count": count }))
        .collect();
    let by_plant = ranked(waters.iter().map(|w| w.plant_id));
    let top_plant: Vec<Value> = by_plant
        .iter()
        .take(3)
        .map(|(id, count)| {
            let name = by_id.get(id).map(|p| p.name.clone());
            json!({ "name": name, "count": count, "photo": photo(*id) })
        })
        .collect();
    let (streak, gap) = streak_and_gap(&dates);

    let repots: Vec<&Repot> = repots.iter().filter(|r| r.date.starts_with(year)).collect();
    let repot_day = ranked(repots.iter().map(|r| r.date.clone()))
        .into_iter()
        .next();
    let repot_plants: HashSet<i64> = repots.iter().map(|r| r.plant_id).collect();

    let card = |p: &Plant, date: &Option<String>| json!({ "name": p.name, "date": date.as_deref().and_then(|d| d.get(..10)), "photo": p.photo });
    let mut newcomers: Vec<&Plant> = plants
        .iter()
        .filter(|p| in_year(&p.started_at) && !mistaken(p))
        .collect();
    newcomers.sort_by(|a, b| a.started_at.cmp(&b.started_at));
    let mut gone: Vec<&Plant> = plants
        .iter()
        .filter(|p| in_year(&p.archived_on) && !mistaken(p))
        .collect();
    gone.sort_by(|a, b| a.archived_on.cmp(&b.archived_on));
    let living: Vec<&Plant> = plants.iter().filter(|p| p.archived_on.is_none()).collect();
    let oldest = living
        .iter()
        .filter(|p| p.started_at.is_some())
        .min_by(|a, b| a.started_at.cmp(&b.started_at))
        .map(|p| json!({ "name": p.name, "since": p.started_at, "photo": p.photo }));

    json!({
        "year": year,
        "total": waters.len(),
        "days": by_day.len(),
        "plants": by_plant.len(),
        "months": months,
        "topDay": top_day,
        "weekdays": weekdays,
        "groups": groups,
        "topPlant": top_plant,
        "streak": streak,
        "gap": gap,
        "repot": {
            "total": repots.len(),
            "plants": repot_plants.len(),
            "topDay": repot_day.as_ref().map(|r| r.0.clone()),
            "topCount": repot_day.map(|r| r.1).unwrap_or(0),
        },
        "new": newcomers.iter().map(|p| card(p, &p.started_at)).collect::<Vec<_>>(),
        "gone": gone.iter().map(|p| card(p, &p.archived_on)).collect::<Vec<_>>(),
        "living": living.len(),
        "oldest": oldest,
    })
}

#[cfg(test)]
mod tests {
    use super::*;

    fn d(s: &str) -> NaiveDate {
        day(s).unwrap()
    }

    fn w(date: &str, plant_id: i64, group: &str) -> Watering {
        Watering {
            date: date.into(),
            plant_id,
            group: group.into(),
        }
    }

    fn plant(id: i64, started: Option<&str>, archived: Option<&str>) -> Plant {
        Plant {
            id,
            name: format!("p{id}"),
            started_at: started.map(Into::into),
            archived_on: archived.map(Into::into),
            photo: None,
        }
    }

    #[test]
    fn streak_and_gap_find_longest_runs() {
        let days = [
            "2026-01-01",
            "2026-01-02",
            "2026-01-05",
            "2026-01-06",
            "2026-01-07",
            "2026-01-07",
            "2026-01-09",
        ]
        .map(d);
        let (s, g) = streak_and_gap(&days);
        assert_eq!(
            s,
            json!({ "days": 3, "from": "2026-01-05", "to": "2026-01-07" })
        );
        assert_eq!(
            g,
            json!({ "days": 2, "from": "2026-01-02", "to": "2026-01-05" })
        );
    }

    #[test]
    fn empty_year_has_no_streak() {
        let (s, g) = streak_and_gap(&[]);
        assert!(s.is_null() && g.is_null());
        let v = build("2026", &[], &[], &[], &HashSet::new());
        assert_eq!(v["total"], 0);
        assert!(v["topDay"].is_null());
    }

    #[test]
    fn counts_only_the_year_and_skips_mistaken_plants() {
        let waters = [
            w("2025-12-31", 1, "호야"),
            w("2026-03-01", 1, "호야"),
            w("2026-03-01", 2, "아이비"),
            w("2026-03-02", 1, "호야"),
        ];
        let plants = [
            plant(1, Some("2026-01-10"), None),
            plant(2, Some("2020-01-01"), Some("2026-05-01 10:00:00")),
            plant(3, Some("2026-07-07"), Some("2026-07-07 00:00:00")),
        ];
        let ever: HashSet<i64> = [1, 2].into();
        let v = build("2026", &waters, &plants, &[], &ever);
        assert_eq!(v["total"], 3);
        assert_eq!(v["days"], 2);
        assert_eq!(v["months"][2], 3);
        assert_eq!(v["topDay"]["date"], "2026-03-01");
        assert_eq!(v["topDay"]["wd"], "일");
        assert_eq!(v["groups"][0], json!({ "name": "호야", "count": 2 }));
        assert_eq!(v["new"].as_array().unwrap().len(), 1);
        assert_eq!(v["gone"][0]["date"], "2026-05-01");
        assert_eq!(v["living"], 1);
        assert_eq!(v["oldest"]["name"], "p1");
    }
}
