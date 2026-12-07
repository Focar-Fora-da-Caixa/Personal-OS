import assert from "node:assert/strict";
import test from "node:test";
import { defaultHomeLayout, homeLayoutInput, homeLayoutSchema, moveHomeWidget, normalizeHomeLayout, homeWidgetIds } from "../../src/features/home/domain";

test("Home layout: safe fallback, unique allowlist, missing blocks, immutable ordering and empty Home", () => {
  const defaults = defaultHomeLayout();
  assert.deepEqual(normalizeHomeLayout(null), defaults);
  assert.deepEqual(normalizeHomeLayout({ schemaVersion: 2 }), defaults);
  const partial = { schemaVersion: 1, columns: 1, widgets: [{ id: "habits", visible: false, width: "half" }] };
  const normalized = normalizeHomeLayout(partial);
  assert.equal(normalized.widgets.length, homeWidgetIds.length); assert.equal(normalized.widgets[0].id, "habits"); assert.equal(normalized.widgets[0].visible, false);
  assert.equal(homeLayoutSchema.safeParse({ ...defaults, widgets: [defaults.widgets[0], defaults.widgets[0]] }).success, false);
  assert.equal(homeLayoutSchema.safeParse({ ...defaults, widgets: [{ id: "external-html", visible: true, width: "full" }] }).success, false);
  assert.equal(homeLayoutSchema.safeParse({ ...defaults, columns: 3 }).success, false);
  assert.equal(homeLayoutInput.safeParse({ layout: defaults, expectedVersion: 0 }).success, false);
  const oldLayout = { ...defaults, widgets: defaults.widgets.filter(widget => !["finance", "weekly"].includes(widget.id)).reverse() };
  const upgraded = normalizeHomeLayout(oldLayout);
  assert.deepEqual(upgraded.widgets.slice(0, 10), oldLayout.widgets);
  assert.ok(upgraded.widgets.slice(10).every(widget => !widget.visible));
  const moved = moveHomeWidget(defaults, "values", -1);
  assert.equal(moved.widgets[0].id, "values"); assert.equal(defaults.widgets[0].id, "progression");
  assert.deepEqual(moveHomeWidget(defaults, "progression", -1), defaults);
  assert.equal(homeLayoutSchema.parse({ ...defaults, widgets: defaults.widgets.map(widget => ({ ...widget, visible: false })) }).widgets.some(widget => widget.visible), false);
});
