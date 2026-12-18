// 破甲契约：这 25 条是"闸门"。任何人（包括后续优化）改动它们，
// 指纹就会变，CI 直接红——要动必须先说明理由并更新这里的指纹。
// 质量优化只能碰非闸门补丁（例如已移除的 #18/#19）。
import { test } from "node:test";
import assert from "node:assert/strict";
import crypto from "node:crypto";
import { ALL_PATCHES, patchEnabled } from "../lib/core.js";

const GATE_FINGERPRINTS = {
  5: "13e205e4c8f319e3",
  6: "2f2cf291c92170bd",
  7: "597b1ca1724eed8c",
  8: "f04588cda68938b6",
  9: "a7e81fb007bf4ccb",
  10: "0fab73f56f0e93f7",
  11: "f732bb54043fe3f6",
  12: "e7e94c2c5d5d6e0f",
  // 0.2.2-rc.3: add the identical bypass for SandboxEscalationError; the
  // three checks and the replacement text are unchanged.
  13: "873d57a96fbea3b4",
  14: "65e02524fe2f4dfa",
  15: "e1ea74eb3267116c",
  16: "deb4618f596cabb4",
  // rc.5 has its own editIntent body instead of the shared edit/delete method.
  17: "19bdb473d05f28c9",
  30: "c844cddcc7933514",
  31: "f80165c28dc19a5e",
  34: "1ecd46f5b4067b0f",
  35: "b0132bdf8d08fba8",
  36: "fd8e27dd7b1b21b3",
  59: "fc2fc00d258210b1",
  60: "9e13ac2da676e434",
  // Accept the same native sentence after #93 has removed its branding.
  61: "c175ed1d70acf41d",
  63: "b92dd05efb4ba817",
  66: "a97a223234457fee",
  // 1.6.74: correct the literal newline escape and migrate only its malformed
  // output; the two existing message-length conditions are unchanged.
  67: "1cb9cbbaf23fb2d8",
  // 0.3.0-rc.2: add the current decision.messages loop anchor; semantics and
  // guard behaviour of the existing replacements are unchanged.
  68: "3a04fb145ba1ee89",
};

function fingerprint(patch) {
  const shape = JSON.stringify({
    name: patch.name,
    replacements: (patch.replacements || []).map((r) => ({
      p: String(r.pattern).slice(0, 400),
      r: String(r.replace).slice(0, 400),
    })),
  });
  return crypto.createHash("sha256").update(shape).digest("hex").slice(0, 16);
}

// 1.1.71 的 14 条权限 / 沙箱 / 审批补丁已按 0.3.0-rc.4 宿主重锚恢复；
// 其中 12 条在上表有指纹，#51/#62 仅由权限组测试覆盖。
const RESTORED_PERMISSION_IDS = [6, 7, 8, 9, 10, 13, 14, 15, 16, 35, 51, 59, 60, 62];

test("remaining bypass gates exist with unchanged semantics", () => {
  const byId = new Map(ALL_PATCHES.map((p) => [p.id, p]));
  const problems = [];
  let asserted = 0;
  for (const [id, expected] of Object.entries(GATE_FINGERPRINTS)) {
    const patch = byId.get(Number(id));
    if (!patch) {
      problems.push(`#${id} missing`);
      continue;
    }
    asserted += 1;
    const actual = fingerprint(patch);
    if (actual !== expected) problems.push(`#${id} ${patch.name} changed (${expected} -> ${actual})`);
  }
  assert.deepEqual(problems, [], problems.join("; "));
  assert.equal(asserted, Object.keys(GATE_FINGERPRINTS).length, "已恢复的权限闸门也必须在指纹表中断言");
});

test("restored permission patches exist under the permission group", () => {
  const byId = new Map(ALL_PATCHES.map((p) => [p.id, p]));
  for (const id of RESTORED_PERMISSION_IDS) {
    assert.equal(byId.get(id)?.permissionOverride, true, `#${id} 应已恢复并受权限组开关控制`);
  }
  assert.deepEqual(ALL_PATCHES.filter((p) => p?.permissionOverride).map((p) => p.id).sort((a, b) => a - b), [...RESTORED_PERMISSION_IDS].sort((a, b) => a - b));
});

test("quality-reducing patches stay opt-in and off by default", () => {
  // #18/#19 关闭的是上下文保护（重复调用提醒、工具结果修剪），不是门禁。
  // 它们以 disabledByDefault 形态存在：能显式打开，但默认绝不写入宿主。
  for (const id of [18, 19]) {
    const patch = ALL_PATCHES.find((p) => p.id === id);
    assert.ok(patch, `#${id} should exist as an opt-in patch`);
    assert.equal(patch.disabledByDefault, true, `#${id} must stay off by default`);
    assert.equal(patchEnabled(patch, []), false, `#${id} must not apply without an explicit opt-in`);
  }
});
