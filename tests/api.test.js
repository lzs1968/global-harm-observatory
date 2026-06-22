process.env.ADMIN_TOKEN = process.env.ADMIN_TOKEN || "test-admin-token";

const assert = require("node:assert/strict");
const test = require("node:test");
const { createApp, detectRiskFlags, validateSubmission } = require("../src/app");

function listen(server) {
  return new Promise(resolve => {
    server.listen(0, "127.0.0.1", () => {
      const { port } = server.address();
      resolve(`http://127.0.0.1:${port}`);
    });
  });
}

async function close(server) {
  await new Promise(resolve => server.close(resolve));
}

test("submission validation protects public queue quality", () => {
  const result = validateSubmission({
    title: "短",
    summary: "太短",
    countryCode: "",
    occurredAt: "",
    location: "",
    sourceUrl: "ftp://example.com"
  });

  assert.equal(result.ok, false);
  assert.equal(result.errors.title, "标题至少需要 8 个字符。");
  assert.equal(result.errors.summary, "摘要至少需要 30 个字符。");
  assert.equal(result.errors.countryCode, "请选择国家或地区。");
  assert.equal(result.errors.occurredAt, "请选择发生日期。");
  assert.equal(result.errors.location, "请填写城市名称（至少 2 个字符）。");
  assert.equal(result.errors.sourceUrl, "来源链接必须以 http:// 或 https:// 开头。");
});

test("risk detector routes sensitive submissions to review", () => {
  const flags = detectRiskFlags({
    title: "未成年人相关正在发生事件",
    summary: "包含儿童、住址、血腥画面和实名指控等高风险词。",
    location: "某城市",
    sourceUrl: "",
    notes: ""
  });

  assert.ok(flags.includes("child_safety_review"));
  assert.ok(flags.includes("graphic_media_review"));
  assert.ok(flags.includes("personal_data_review"));
  assert.ok(flags.includes("ongoing_threat_review"));
  assert.ok(flags.includes("defamation_review"));
  assert.ok(flags.includes("missing_public_source"));
});

test("api serves events, analytics, submissions, and admin review", async () => {
  const server = createApp();
  const base = await listen(server);

  try {
    const health = await fetch(`${base}/health`).then(res => res.json());
    assert.equal(health.ok, true);

    const events = await fetch(`${base}/api/events`).then(res => res.json());
    assert.ok(events.length >= 4);
    assert.equal(events.some(event => "internalNotes" in event), false);
    for (const event of events) {
      assert.ok(event.city, "event should include city");
      assert.ok(event.lat && event.lon, "event should include coordinates");
      assert.ok(
        ["city", "city-approx"].includes(event.locationPrecision),
        `event ${event.id} should be city-level`
      );
    }

    const analytics = await fetch(`${base}/api/analytics`).then(res => res.json());
    assert.ok(analytics.totals.events >= 4);
    assert.ok(analytics.totals.cities >= 4);
    assert.ok(Array.isArray(analytics.heat));
    assert.ok(analytics.heat.every(item => item.city && item.lat && item.lon));

    const denied = await fetch(`${base}/api/submissions`).then(res => res.json());
    assert.equal(denied.error, "admin_token_required");

    const submissionResponse = await fetch(`${base}/api/submissions`, {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({
        type: "new-event",
        title: "样例测试提交事件",
        summary: "这是一条自动化测试创建的匿名提交，用于确认隔离审核队列和风险标记流程可以正常工作。",
        countryCode: "US",
        location: "Test City",
        occurredAt: "2026-06-01",
        sourceName: "测试来源",
        sourceUrl: "https://example.com/test-source"
      })
    });
    assert.equal(submissionResponse.status, 201);
    const submission = await submissionResponse.json();
    assert.match(submission.id, /^SUB-/);
    assert.match(submission.queryCode, /^[A-F0-9]+$/);

    const queue = await fetch(`${base}/api/submissions`, {
      headers: { "x-admin-token": "test-admin-token" }
    }).then(res => res.json());
    assert.ok(queue.some(item => item.id === submission.id));

    const reviewResponse = await fetch(`${base}/api/submissions/${submission.id}/review`, {
      method: "PATCH",
      headers: {
        "content-type": "application/json",
        "x-admin-token": "test-admin-token"
      },
      body: JSON.stringify({
        decision: "accept",
        note: "Automated test acceptance"
      })
    });
    assert.equal(reviewResponse.status, 200);
    const reviewed = await reviewResponse.json();
    assert.equal(reviewed.moderationStatus, "accepted");
  } finally {
    await close(server);
  }
});
