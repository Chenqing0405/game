import { useEffect, useMemo, useRef, useState } from "react";
import { Link, Navigate } from "react-router-dom";
import { useTeamSession } from "../context/TeamSession";
import { isPastReminderTime } from "../lib/dates";
import { growthInCurrentStage, stageIndex, stageLabel } from "../lib/pet";
import { isSupabaseConfigured } from "../lib/supabaseClient";
import { supabase } from "../lib/supabaseClient";

function petEmoji(growth: number): string {
  const s = stageIndex(growth);
  if (s === 0) return "🥚";
  if (s === 1) return "🐣";
  if (s === 2) return "🐤";
  if (s === 3) return "🐦";
  return "🦅";
}

export default function TeamRoom() {
  const t = useTeamSession();
  const fileRef = useRef<HTMLInputElement>(null);
  const notifiedDayRef = useRef<string | null>(null);
  const [now, setNow] = useState(() => new Date());
  const [notifAsked, setNotifAsked] = useState(false);

  useEffect(() => {
    const id = window.setInterval(() => setNow(new Date()), 60_000);
    return () => window.clearInterval(id);
  }, []);

  const doneIds = useMemo(() => new Set(t.checkInsToday.map((c) => c.userId)), [t.checkInsToday]);
  const totalMembers = t.members.length;
  const doneCount = t.members.filter((m) => doneIds.has(m.userId)).length;
  const allDone = totalMembers === 4 && doneCount === 4;
  const showEveningAlert = isPastReminderTime(now) && !allDone && totalMembers > 0;

  useEffect(() => {
    if (!t.team || notifAsked) return;
    if (!showEveningAlert) return;
    if (typeof Notification === "undefined") return;
    if (Notification.permission === "default") {
      void Notification.requestPermission().finally(() => setNotifAsked(true));
    } else {
      setNotifAsked(true);
    }
  }, [t.team, showEveningAlert, notifAsked]);

  useEffect(() => {
    if (!showEveningAlert || typeof Notification === "undefined") return;
    if (Notification.permission !== "granted") return;
    const pending = t.members.filter((m) => !doneIds.has(m.userId)).map((m) => m.displayName);
    if (pending.length === 0) return;
    if (notifiedDayRef.current === t.today) return;
    notifiedDayRef.current = t.today;
    try {
      new Notification("组队运动宠 · 今日尚未全员打卡", {
        body: `待完成：${pending.join("、")}`,
        tag: `team-reminder-${t.today}`,
      });
    } catch {
      /* ignore */
    }
  }, [showEveningAlert, t.members, t.today, doneIds]);

  if (!t.team) {
    return <Navigate to="/" replace />;
  }

  const cloud = isSupabaseConfigured();

  return (
    <div className="mx-auto flex min-h-full max-w-3xl flex-col gap-6 px-4 py-8">
      <nav className="flex flex-wrap items-center justify-between gap-3 text-sm">
        <Link className="text-cyan-300 hover:text-cyan-200" to="/">
          ← 返回首页
        </Link>
        <Link className="text-slate-400 hover:text-white" to="/rank">
          排行榜
        </Link>
      </nav>

      {showEveningAlert ? (
        <div className="rounded-2xl border border-amber-400/50 bg-amber-950/50 px-4 py-3 text-sm text-amber-50">
          <p className="font-semibold">22:00 全队提醒</p>
          <p className="mt-1 text-amber-100/90">
            当日须四人全部上传运动打卡图后，全队才可获得宠物饲料；{" "}
            <span className="font-semibold text-white">当前未满足条件，当日饲料不予发放。</span>
          </p>
          <p className="mt-2 text-xs text-amber-200/80">
            待完成：
            {t.members
              .filter((m) => !doneIds.has(m.userId))
              .map((m) => m.displayName)
              .join("、") || "无"}
          </p>
        </div>
      ) : null}

      {t.error ? (
        <div className="rounded-2xl border border-rose-500/40 bg-rose-950/40 px-4 py-3 text-sm text-rose-100">
          {t.error}
        </div>
      ) : null}

      <header className="space-y-2">
        <h1 className="font-display text-3xl font-semibold text-white">{t.team.name}</h1>
        <p className="text-sm text-slate-400">
          邀请码 <span className="font-mono text-lg text-cyan-200">{t.team.code}</span> · 今日{" "}
          <span className="text-slate-200">{t.today}</span>
        </p>
        <p className="rounded-xl bg-slate-900/80 px-3 py-2 text-sm text-slate-200 ring-1 ring-white/10">
          今日目标：{t.team.dailyGoal}
        </p>
      </header>

      {!cloud ? (
        <section className="rounded-2xl bg-violet-950/40 px-4 py-3 text-sm text-violet-100 ring-1 ring-violet-400/30">
          <p className="font-semibold">演示：四人同机切换</p>
          <p className="mt-1 text-xs text-violet-200/80">
            点击队员切换身份，用于在本机模拟四人分别打卡。
          </p>
          <div className="mt-3 flex flex-wrap gap-2">
            {t.members.map((m, i) => (
              <button
                key={m.userId}
                type="button"
                onClick={() => t.demoSetSlot(i)}
                className={`rounded-full px-3 py-1.5 text-xs font-medium ring-1 transition ${
                  m.userId === t.self.userId
                    ? "bg-violet-500 text-white ring-violet-300"
                    : "bg-slate-900 text-slate-200 ring-white/10 hover:bg-slate-800"
                }`}
              >
                {m.displayName}
              </button>
            ))}
          </div>
        </section>
      ) : null}

      <section className="grid gap-4 md:grid-cols-2">
        <div className="rounded-3xl bg-slate-900/70 p-5 ring-1 ring-white/10">
          <h2 className="font-display text-lg font-semibold text-white">今日打卡</h2>
          <p className="mt-1 text-xs text-slate-400">
            支持手环、跑步路线、健身房等运动相关图片；勿上传证件、住址等隐私内容。
          </p>
          <input
            ref={fileRef}
            type="file"
            accept="image/*"
            className="hidden"
            disabled={t.busy}
            onChange={async (e) => {
              const f = e.target.files?.[0];
              if (!f) return;
              await t.checkInUpload(f);
              e.target.value = "";
            }}
          />
          <button
            type="button"
            disabled={t.busy}
            onClick={() => fileRef.current?.click()}
            className="mt-4 w-full rounded-xl bg-cyan-500/90 py-3 text-sm font-semibold text-slate-950 hover:bg-cyan-400 disabled:opacity-50"
          >
            {doneIds.has(t.self.userId) ? "已打卡（可重新上传覆盖）" : "上传运动截图打卡"}
          </button>
          <p className="mt-2 text-xs text-slate-500">选择本地图片上传，保存后可在下方队员列表中查看。</p>
          <p className="mt-3 text-sm text-slate-300">
            进度：<span className="font-semibold text-white">{doneCount}</span> /{" "}
            <span className="font-semibold text-white">{totalMembers}</span>
            {allDone ? (
              <span className="ml-2 text-emerald-300">· 当日四人已完成，已发放 1 份饲料</span>
            ) : (
              <span className="ml-2 text-slate-500">· 四人未满或未全员完成，当日不发放饲料</span>
            )}
          </p>
        </div>

        <div className="rounded-3xl bg-slate-900/70 p-5 ring-1 ring-white/10">
          <h2 className="font-display text-lg font-semibold text-white">队伍宠物</h2>
          <div className="mt-3 flex items-center gap-4">
            <div className="text-6xl">{petEmoji(t.team.petGrowth)}</div>
            <div className="min-w-0 flex-1 space-y-1 text-sm">
              <p className="text-slate-300">{stageLabel(t.team.petGrowth)}</p>
              <p className="text-xs text-slate-500">
                成长点 {t.team.petGrowth} / 28 · 当前阶段内 {growthInCurrentStage(t.team.petGrowth)} / 7
              </p>
              <p className="text-xs text-slate-500">
                饲料库存 {t.team.feedStock} · 已养成宠物 {t.team.petsCompleted} 只
              </p>
            </div>
          </div>
          <div className="mt-4 h-2 overflow-hidden rounded-full bg-slate-800">
            <div
              className="h-full rounded-full bg-gradient-to-r from-cyan-400 to-emerald-400 transition-all"
              style={{ width: `${(t.team.petGrowth / 28) * 100}%` }}
            />
          </div>
          <div className="mt-4 flex flex-wrap gap-2">
            <button
              type="button"
              disabled={t.busy || t.team.feedStock <= 0 || t.team.petGrowth >= 28}
              onClick={() => void t.feedPet()}
              className="rounded-xl bg-emerald-500/90 px-4 py-2 text-sm font-semibold text-slate-950 hover:bg-emerald-400 disabled:opacity-40"
            >
              喂食（消耗 1 饲料，+1 成长）
            </button>
            {t.team.petGrowth >= 28 ? (
              <button
                type="button"
                disabled={t.busy}
                onClick={() => void t.adoptNextPet()}
                className="rounded-xl bg-fuchsia-500/90 px-4 py-2 text-sm font-semibold text-white hover:bg-fuchsia-400 disabled:opacity-40"
              >
                领取激励 · 开启下一只宠物
              </button>
            ) : null}
          </div>
          {t.team.petGrowth >= 28 ? (
            <p className="mt-3 text-sm text-fuchsia-100/90">
              恭喜全队养成一只宠物！你们解锁了「宿舍群炫耀权」与「下周继续卷」的心理 buff——记得点按钮把计数记入账本并孵化下一只。
            </p>
          ) : null}
        </div>
      </section>

      <section className="rounded-3xl bg-slate-900/70 p-5 ring-1 ring-white/10">
        <h2 className="font-display text-lg font-semibold text-white">队员状态</h2>
        <ul className="mt-3 divide-y divide-white/5">
          {t.members.map((m) => {
            const cin = t.checkInsToday.find((c) => c.userId === m.userId);
            return (
              <li key={m.userId} className="flex flex-wrap items-center gap-3 py-3">
                <div className="min-w-0 flex-1">
                  <p className="font-medium text-white">
                    {m.displayName}
                    {m.userId === t.self.userId ? (
                      <span className="ml-2 text-xs text-cyan-300">（当前你）</span>
                    ) : null}
                  </p>
                  <p className="text-xs text-slate-500">
                    {doneIds.has(m.userId) ? "已上传运动截图" : "尚未打卡"}
                  </p>
                </div>
                {cin ? (
                  <a
                    href={cin.imageUrl}
                    target="_blank"
                    rel="noreferrer"
                    className="text-xs text-cyan-300 hover:underline"
                  >
                    查看图片
                  </a>
                ) : null}
              </li>
            );
          })}
        </ul>
        {cloud && supabase ? (
          <p className="mt-2 text-xs text-slate-500">
            云端组队：分享本页链接与邀请码，队员各自打开同一部署地址加入；需在 Supabase 开启 Anonymous
            登录。
          </p>
        ) : null}
      </section>
    </div>
  );
}
