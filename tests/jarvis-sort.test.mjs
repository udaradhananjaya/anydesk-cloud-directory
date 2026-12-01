import test from "node:test";
import assert from "node:assert/strict";
import { sortServices } from "../jarvis-data.js";

const names = rows => rows.map(row => row.name);

test("service names sort naturally in both directions without changing saved order", () => {
  const rows = [{id: "a", name: "Server 10"}, {id: "b", name: "server 2"}, {id: "c", name: "Alpha"}];
  assert.deepEqual(names(sortServices(rows, "name")), ["Alpha", "server 2", "Server 10"]);
  assert.deepEqual(names(sortServices(rows, "name", "descending")), ["Server 10", "server 2", "Alpha"]);
  assert.deepEqual(names(rows), ["Server 10", "server 2", "Alpha"]);
});

for (const field of ["home", "tailscale"]) {
  test(`${field} sorts IP octets and ports numerically, ignoring HTTP schemes`, () => {
    const rows = [
      {id: "a", name: "Ten", [field]: "http://10.0.0.10:80"},
      {id: "b", name: "Port 100", [field]: "https://10.0.0.2:100"},
      {id: "c", name: "Port 9", [field]: "10.0.0.2:9"}
    ];
    assert.deepEqual(names(sortServices(rows, field)), ["Port 9", "Port 100", "Ten"]);
    assert.deepEqual(names(sortServices(rows, field, "descending")), ["Ten", "Port 100", "Port 9"]);
  });
}

test("matching addresses use service names as a consistent tie breaker", () => {
  const rows = [{id: "b", name: "Beta", home: "10.0.0.1:80"}, {id: "a", name: "Alpha", home: "10.0.0.1:80"}];
  assert.deepEqual(names(sortServices(rows, "home")), ["Alpha", "Beta"]);
});

test("empty collections and missing fields do not break sorting", () => {
  assert.deepEqual(sortServices([], "name"), []);
  const rows = [{id: "b", name: "Beta"}, {id: "a", name: "Alpha", home: "10.0.0.1:80"}];
  assert.deepEqual(names(sortServices(rows, "home")), ["Beta", "Alpha"]);
});
