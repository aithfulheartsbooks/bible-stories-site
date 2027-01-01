import assert from "node:assert/strict";
import test from "node:test";
import { STORY_MAP_STOP_IDS } from "@/data/story-map-stops";
import { STORY_MAP_LOOK_AROUND_STOP_IDS, storyMapLookAroundAvailable } from "@/lib/story-map-look-around";

test("Look around stop ids are real story-map stops", () => {
  const stopIds = new Set<string>(STORY_MAP_STOP_IDS);
  assert.equal(STORY_MAP_LOOK_AROUND_STOP_IDS.length, 26);
  for (const id of STORY_MAP_LOOK_AROUND_STOP_IDS) {
    assert.equal(stopIds.has(id), true, id);
  }
  assert.equal(storyMapLookAroundAvailable("noah", "embed-key"), true);
  assert.equal(storyMapLookAroundAvailable("creation", "embed-key"), false);
});
