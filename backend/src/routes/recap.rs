use std::collections::HashSet;

use crate::core::app::{HResult, Reply, Req, Routes, require_auth};
use crate::core::db;
use crate::params;
use crate::recap::{self, Plant, Repot, Watering};

fn text(row: &db::Row, key: &str) -> Option<String> {
    db::text(row, key).map(str::to_string)
}

async fn get(req: Req) -> HResult {
    let year = req.param("year").to_string();
    if year.len() != 4 || !year.bytes().all(|b| b.is_ascii_digit()) {
        return Ok(Reply::error(400, "invalid_year"));
    }
    let c = db::conn();
    let waters: Vec<Watering> = db::all(
        &c,
        "SELECT substr(w.watered_at, 1, 10) AS d, w.plant_id,
           coalesce(s.group_name, s.name, p.name) AS grp
         FROM watering_logs w JOIN plants p ON p.id = w.plant_id
         LEFT JOIN species s ON s.id = p.species_id
         WHERE substr(w.watered_at, 1, 4) = ? ORDER BY w.watered_at, w.id",
        params![year.clone()],
    )?
    .iter()
    .map(|r| Watering {
        date: text(r, "d").unwrap_or_default(),
        plant_id: db::int(r, "plant_id").unwrap_or(0),
        group: text(r, "grp").unwrap_or_default(),
    })
    .collect();
    let plants: Vec<Plant> = db::all(
        &c,
        "SELECT p.id, p.name, p.started_at, substr(p.archived_at, 1, 10) AS archived_on,
           (SELECT path FROM photos ph WHERE ph.plant_id = p.id
             ORDER BY ph.is_primary DESC, ph.taken_at DESC, ph.id DESC LIMIT 1) AS photo
         FROM plants p ORDER BY p.id",
        params![],
    )?
    .iter()
    .map(|r| Plant {
        id: db::int(r, "id").unwrap_or(0),
        name: text(r, "name").unwrap_or_default(),
        started_at: text(r, "started_at"),
        archived_on: text(r, "archived_on"),
        photo: text(r, "photo"),
    })
    .collect();
    let repots: Vec<Repot> = db::all(
        &c,
        "SELECT substr(repotted_at, 1, 10) AS d, plant_id FROM repotting_logs
         WHERE substr(repotted_at, 1, 4) = ? ORDER BY repotted_at, id",
        params![year.clone()],
    )?
    .iter()
    .map(|r| Repot {
        date: text(r, "d").unwrap_or_default(),
        plant_id: db::int(r, "plant_id").unwrap_or(0),
    })
    .collect();
    let watered_ever: HashSet<i64> =
        db::all(&c, "SELECT DISTINCT plant_id FROM watering_logs", params![])?
            .iter()
            .filter_map(|r| db::int(r, "plant_id"))
            .collect();
    Ok(Reply::ok(recap::build(
        &year,
        &waters,
        &plants,
        &repots,
        &watered_ever,
    )))
}

pub fn register(r: &mut Routes) {
    r.add("GET", "/api", "/recap/:year", Some(require_auth), get);
}
