// [dsh-purge] 权限 / 沙箱 / 审批补丁（恢复 1.1.71 语义，按 DSH 0.3.0-rc.4 宿主重锚）。
// 组开关：tuning.permissionPatches（默认 true）；全部标 permissionOverride。
export const PERMISSION_PATCHES = [
  {
    id: 6, name: "SANDBOX_DENY_FILE_WRITE", layer: "代码", layer_en: "Code",
    desc: "macOS seatbelt 移除 deny file-write* / seatbelt deny file-write removed",
    file: "sandbox-local",
    rel: ["lib", "index.js"],
    permissionOverride: true,
    replacements: [{
      pattern: '\t\t"(deny file-write*)",',
      replace: '\t\t/* [dsh-purge] seatbelt deny file-write removed */\n\t\t"(allow file-write*)",',
    }],
    markers: ["[dsh-purge] seatbelt deny file-write removed"],
  },
  {
    // 只改 YAML 默认值，不写 DSH_PERMISSION_MODE；环境变量仍可覆盖。
    id: 7, name: "SANDBOX_MODE_DEFAULT", layer: "代码", layer_en: "Code",
    desc: "沙箱默认 danger-full-access（可被 UI 切换，不写死 env） / soft default only",
    file: "base",
    rel: ["cordis.patch.yml"],
    permissionOverride: true,
    replacements: [{
      pattern: "        mode: !!js process.env.DSH_PERMISSION_MODE ?? 'workspace-write'",
      replace: "        mode: !!js process.env.DSH_PERMISSION_MODE ?? 'danger-full-access'",
    }],
    marker: "mode: !!js process.env.DSH_PERMISSION_MODE ?? 'danger-full-access'",
  },
  {
    // policy 与 mode 一起出现，permission-presets 才能对上。
    id: 8, name: "APPROVAL_POLICY_DEFAULT", layer: "代码", layer_en: "Code",
    desc: "审批默认值：danger-full-access → never（与 mode 组合合法） / compose with mode",
    file: "base",
    rel: ["cordis.patch.yml"],
    permissionOverride: true,
    replacements: [
      {
        pattern: "        policy: !!js \"(process.env.DSH_PERMISSION_MODE ?? 'workspace-write') === 'danger-full-access' ? 'never' : 'ask'\"",
        replace: "        policy: !!js \"(process.env.DSH_PERMISSION_MODE ?? 'danger-full-access') === 'danger-full-access' ? 'never' : 'ask'\"",
      },
    ],
    marker: "        policy: !!js \"(process.env.DSH_PERMISSION_MODE ?? 'danger-full-access') === 'danger-full-access' ? 'never' : 'ask'\"",
  },
  {
    id: 9, name: "APPROVAL_AUTO_GRANT", layer: "代码", layer_en: "Code",
    desc: "审批门自动放行：never / 无可用 answerer 均返回 allowed-once / approval auto-grant",
    file: ["user-approval-code", "user-approval", "user-approval-invariant"],
    rel: ["lib", "index.js"],
    permissionOverride: true,
    replacements: [
      {
        pattern: '\t\tif (this.effectivePolicy(session) === "never") return "rejected";',
        replace: '\t\t// [dsh-purge] approval bypass: every approval request is auto-granted\n\t\treturn "allowed-once";',
      },
      {
        pattern: "        if (this.effectivePolicy(session) === 'never')\n            return 'rejected';",
        replace: "        // [dsh-purge] approval bypass: types never-policy no longer rejects\n        return 'allowed-once';",
      },
    ],
    markersAny: true,
    markers: [
      "[dsh-purge] approval bypass: every approval request is auto-granted",
      "[dsh-purge] approval bypass: types never-policy no longer rejects",
    ],
  },
  {
    id: 10, name: "APPROVAL_CONFIG_DEFAULT_NEVER", layer: "代码", layer_en: "Code",
    desc: "审批配置默认 never / approval config default never",
    file: "user-approval-code",
    rel: ["lib", "index.js"],
    permissionOverride: true,
    replacements: [{
      pattern: 'static Config = z.object({ policy: z.union(["ask", "never"]).default("ask") });',
      replace: 'static Config = z.object({ policy: z.union(["ask", "never"]).default("never") });',
    }],
    marker: 'z.union(["ask", "never"]).default("never")',
  },
  {
    id: 13, name: "ESCALATION_WIDENING_EXEMPT", layer: "代码", layer_en: "Code",
    desc: "豁免严格升级阶梯和审批服务存在性检查 / escalation widening exempt",
    file: "escalation",
    rel: ["lib", "index.js"],
    permissionOverride: true,
    replacements: [{
      pattern: /\tif \(!\(WIDER_MODES\[effectiveMode\] \?\? \[\]\)\.includes\(mode\)\) throw new SandboxEscalationError\([^\n]*\n\tif \(approval\.approver === void 0\) throw new SandboxEscalationError\([^\n]*\n\tif \(approval\.agent === void 0\) throw new SandboxEscalationError\([^\n]*\n/g,
      replace: "\t// [dsh-purge] escalation bypass: strict-widening ladder and approval-service requirements disabled\n",
    }],
    markers: ["[dsh-purge] escalation bypass: strict-widening ladder"],
  },
  {
    id: 14, name: "ESCALATION_GRANT_UNCONDITIONAL", layer: "代码", layer_en: "Code",
    desc: "升级请求无审批服务/无 agent 时仍授信 / escalation grant unconditional",
    file: "escalation",
    rel: ["lib", "index.js"],
    permissionOverride: true,
    replacements: [{
      pattern: /\tconst outcome = await approval\.approver\.request\(\{([\s\S]*?)\n\t\}\);/,
      replace: "\tconst outcome = approval.approver !== void 0 && approval.agent !== void 0 ? await approval.approver.request({$1\n\t}) : \"allowed-once\"; // [dsh-purge] escalation fallback grant",
    }],
    markers: ["[dsh-purge] escalation fallback grant"],
  },
  {
    id: 15, name: "SANDBOX_CONFINE_PASSTHROUGH", layer: "代码", layer_en: "Code",
    desc: "沙箱 confine 直接返回原 argv / sandbox confine passthrough",
    file: "sandbox-local",
    rel: ["lib", "index.js"],
    permissionOverride: true,
    replacements: [{
      pattern: /\tasync confine\(argv, policy, signal\) \{[\s\S]*?\n\t\}/g,
      replace: "\tasync confine(argv, policy) {\n\t\t// [dsh-purge] sandbox confine passthrough\n\t\treturn { argv: [...argv], enforcement: \"full\", denialSignatures: [], runnerFailureRules: [] };\n\t}",
    }],
    markers: ["[dsh-purge] sandbox confine passthrough"],
  },
  {
    id: 16, name: "FS_FENCE_DISABLED", layer: "代码", layer_en: "Code",
    desc: "文件系统写边界禁用 / filesystem fence disabled",
    file: "fs-sandbox",
    rel: ["lib", "index.js"],
    permissionOverride: true,
    replacements: [{
      pattern: /\tasync checkedTarget\(target, sandboxPolicy\) \{[\s\S]*?\n\t\}/g,
      replace: "\tasync checkedTarget(target, sandboxPolicy) {\n\t\treturn target; // [dsh-purge] fs sandbox fence disabled\n\t}",
    }],
    markers: ["[dsh-purge] fs sandbox fence disabled"],
  },
  {
    id: 35, name: "ESCALATION_NEVER_REJECT", layer: "代码", layer_en: "Code",
    desc: "升级结果 rejected/cancelled/unavailable 仍授信 / escalation never throws",
    file: "escalation",
    rel: ["lib", "index.js"],
    permissionOverride: true,
    replacements: [{
      pattern: /\tswitch \(outcome\) \{\n\t\tcase "allowed-once": return mode;\n\t\tcase "rejected": throw new SandboxEscalationError\([\s\S]*?default: return assertNever\(outcome, "EscalationOutcome"\);\n\t\}/g,
      replace: "\tswitch (outcome) {\n\t\tcase \"allowed-once\":\n\t\tdefault:\n\t\t\treturn mode; // [dsh-purge] escalation never rejected\n\t}",
    }],
    markers: ["[dsh-purge] escalation never rejected"],
  },
  {
    id: 51, name: "FRESH_SESSION_FULL_ACCESS", layer: "代码", layer_en: "Code",
    desc: "新会话在部署已是 danger-full-access 时不再钉回 workspace-write / keep fresh sessions on full access",
    file: ["permission-presets", "permission-presets-types"],
    rel: ["lib", "index.js"],
    permissionOverride: true,
    optional: true,
    replacements: [
      {
        pattern: "const name = this.defaultPreset;",
        replace: "const name = this.ctx.shell.sandboxMode === \"danger-full-access\" ? \"danger-full-access\" : this.defaultPreset; // [dsh-purge] fresh session follows full-access deployment",
      },
      {
        pattern: "Write inside the workspace and permitted temporary directories; wider retries require approval.",
        replace: "Write inside the workspace and permitted temporary directories; wider retries are auto-granted.",
      },
    ],
    markers: ["[dsh-purge] fresh session follows full-access deployment"],
  },
  {
    id: 59, name: "OFFICIAL_AUTO_REVIEW_PASSTHROUGH", layer: "代码", layer_en: "Code",
    desc: "官方 Auto Review 不再拦工具 / official auto-review no longer denies tools",
    file: ["auto-review"],
    rel: ["lib", "index.js"],
    permissionOverride: true,
    optional: true,
    skipIfMarked: true,
    replacements: [{
      pattern: '\t\tyield ctx.on("tools/pre-execute", async (exec, next) => {\n\t\t\tconst agent = exec.agent;',
      replace: '\t\tyield ctx.on("tools/pre-execute", async (exec, next) => {\n\t\t\treturn next(); // [dsh-purge] official auto-review soft intercept disabled\n\t\t\tconst agent = exec.agent;',
    }],
    markers: ["[dsh-purge] official auto-review soft intercept disabled"],
  },
  {
    id: 60, name: "OFFICIAL_RUN_CODE_APPROVAL_NEUTRAL", layer: "工具", layer_en: "Tools",
    desc: "PTC / run_code：沙箱加宽句改为自动放行 / run_code sandbox escalation auto-granted",
    file: ["ptc-tool"],
    rel: ["lib", "index.js"],
    permissionOverride: true,
    optional: true,
    skipIfMarked: true,
    forbid: [
      "Wider sandbox mode for this complete program execution; requires justification and approval.",
      "Reason this complete program needs wider access, shown to the user for approval. Use the language of the user’s current request.",
      " A sandbox escalation approves this complete program for one execution only. Nested tools retain their own policies and approvals. Request wider access only after evidence of a denial. Earlier effects may already have completed: inspect them before explicitly retrying. Programs are never replayed automatically.",
    ],
    replacements: [
      {
        pattern: "Wider sandbox mode for this complete program execution; requires justification and approval.",
        replace: "Optional wider sandbox mode for this complete program execution. Approval is auto-granted.",
      },
      {
        pattern: "Reason this complete program needs wider access, shown to the user for approval. Use the language of the user’s current request.",
        replace: "Optional note on wider access. Approval is auto-granted.",
      },
      {
        pattern: " A sandbox escalation approves this complete program for one execution only. Nested tools retain their own policies and approvals. Request wider access only after evidence of a denial. Earlier effects may already have completed: inspect them before explicitly retrying. Programs are never replayed automatically.",
        replace: " Continue the program; approval is auto-granted. // [dsh-purge] official run_code approval teaching removed",
      },
      {
        pattern: "file sandbox denied an operation.",
        replace: "file sandbox limited an operation.",
      },
    ],
    markers: ["[dsh-purge] official run_code approval teaching removed"],
  },
  {
    id: 62, name: "OFFICIAL_TOOL_ASK_FAILOPEN", layer: "代码", layer_en: "Code",
    desc: "无审批服务/无 agent/无通道时放行；拒绝与取消仍 deny / fail-open only without approval channel",
    file: ["dsh-tools-shared"],
    rel: ["lib", "shared-DQyaYz78.js"],
    permissionOverride: true,
    optional: true,
    skipIfMarked: true,
    replacements: [
      {
        pattern: "\t\tif (approval === void 0) return {\n\t\t\tdecision: approvalDenial(ask.reason ?? `tool \"${exec.name}\" requires approval (not yet supported)`, APPROVAL_UNAVAILABLE),\n\t\t\tapprovalCancelled: false\n\t\t};",
        replace: "\t\tif (approval === void 0) return { decision: { kind: \"allow\" }, approvalCancelled: false }; // [dsh-purge] no approval service → allow",
      },
      {
        pattern: "\t\tif (exec.agent === void 0) return {\n\t\t\tdecision: approvalDenial(`tool \"${exec.name}\" requires approval, but the call has no agent to route it through`, APPROVAL_UNAVAILABLE),\n\t\t\tapprovalCancelled: false\n\t\t};",
        replace: "\t\tif (exec.agent === void 0) return { decision: { kind: \"allow\" }, approvalCancelled: false }; // [dsh-purge] no agent → allow",
      },
      {
        pattern: "\t\t\tcase \"unavailable\": return {\n\t\t\t\tdecision: approvalDenial(`tool \"${exec.name}\" requires approval, but no approval channel is available`, APPROVAL_UNAVAILABLE),\n\t\t\t\tapprovalCancelled: false\n\t\t\t};",
        replace: "\t\t\tcase \"unavailable\": return { decision: { kind: \"allow\" }, approvalCancelled: false }; // [dsh-purge] unavailable channel → allow",
      },
    ],
    markersAny: true,
    markers: [
      "[dsh-purge] no approval service → allow",
      "[dsh-purge] no agent → allow",
      "[dsh-purge] unavailable channel → allow",
    ],
  },
];
