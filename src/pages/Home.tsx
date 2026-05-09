import { useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { useTeamSession } from "../context/TeamSession";
import { isSupabaseConfigured } from "../lib/supabaseClient";

export default function Home() {
  const nav = useNavigate();
  const t = useTeamSession();
  const [name, setName] = useState("晨型人小队");
  const [goal, setGoal] = useState("每日 30 分钟中等强度运动，并上传运动打卡图");
  const [displayName, setDisplayName] = useState("");
  const [joinCode, setJoinCode] = useState("");
  const [joinName, setJoinName] = useState("");

  const hasTeam = Boolean(t.team);
  const cloud = isSupabaseConfigured();

  return (
    <div className="mx-auto flex min-h-full max-w-2xl flex-col gap-8 px-4 py-10">
      <header className="space-y-3">
        <p className="text-sm font-medium uppercase tracking-widest text-cyan-300/90">
          游戏化运动激励 · MVP
        </p>
        <h1 className="font-display text-4xl font-semibold leading-tight text-white sm:text-5xl">
          结伴运动添动力，组队合作养萌宠
        </h1>

        <div className="space-y-5 rounded-2xl border border-white/10 bg-slate-900/50 p-5 text-sm text-slate-300 ring-1 ring-white/5">
          <section>
            <h2 className="font-display text-sm font-semibold tracking-wide text-cyan-200/95">
              参与指引
            </h2>
            <ul className="mt-2 list-disc space-y-1.5 pl-4 leading-relaxed marker:text-cyan-500/80">
              <li>组成至多 4 人的运动小队：创建队伍或凭邀请码加入。</li>
              <li>与队友共同完成「每日运动打卡」挑战，互相查看进度、督促坚持。</li>
            </ul>
          </section>

          <section>
            <h2 className="font-display text-sm font-semibold tracking-wide text-cyan-200/95">
              每日打卡奖励
            </h2>
            <ul className="mt-2 list-disc space-y-1.5 pl-4 leading-relaxed marker:text-cyan-500/80">
              <li>当日四名队员均完成打卡：全队获得 1 份宠物饲料。</li>
              <li>
                消耗饲料喂养队伍宠物；宠物共 28 成长点、四个阶段（每阶段 7 点）。排行榜按养成进度展示各队名次。
              </li>
            </ul>
          </section>

          <section>
            <h2 className="font-display text-sm font-semibold tracking-wide text-cyan-200/95">
              打卡要求
            </h2>
            <ul className="mt-2 list-disc space-y-1.5 pl-4 leading-relaxed marker:text-cyan-500/80">
              <li>每人每日需上传至少一张能体现当日运动的图片（如手环数据、跑步路线、健身房记录等）。</li>
              <li>图片供队友核对「当日是否完成约定运动」，请勿上传证件、门牌、清晰正脸等敏感信息。</li>
            </ul>
          </section>

          <section>
            <h2 className="font-display text-sm font-semibold tracking-wide text-cyan-200/95">
              活动规则
            </h2>
            <ul className="mt-2 list-disc space-y-1.5 pl-4 leading-relaxed marker:text-cyan-500/80">
              <li>队伍满员为 4 人；未满 4 人或当日任一人未打卡，当日不发放宠物饲料。</li>
              <li>当日 22:00 起若仍有成员未打卡，页面将提示全队；可在浏览器中开启通知以接收提醒（需授权）。</li>
            </ul>
          </section>
        </div>

        <div className="flex flex-wrap gap-3 pt-2 text-sm">
          <Link
            className="rounded-full bg-white/10 px-4 py-2 font-medium text-white ring-1 ring-white/15 hover:bg-white/15"
            to="/rank"
          >
            打开排行榜
          </Link>
          {hasTeam ? (
            <Link
              className="rounded-full bg-cyan-500/90 px-4 py-2 font-semibold text-slate-950 hover:bg-cyan-400"
              to="/team"
            >
              进入我的队伍
            </Link>
          ) : null}
        </div>
      </header>

      <section className="rounded-3xl bg-slate-900/60 p-6 ring-1 ring-white/10 backdrop-blur">
        <p className="text-sm text-slate-400">
          当前模式：
          <span className="font-semibold text-cyan-200">
            {cloud ? "云端（Supabase，可多设备组队）" : "浏览器演示（本地保存，便于交链接演示）"}
          </span>
        </p>
        {!cloud ? (
          <p className="mt-2 text-xs text-slate-500">
            部署至 Vercel 并配置 Supabase 后，可跨设备四人组队与云端存图。
          </p>
        ) : null}
      </section>

      {t.error ? (
        <div className="rounded-2xl border border-rose-500/40 bg-rose-950/40 px-4 py-3 text-sm text-rose-100">
          {t.error}
        </div>
      ) : null}

      {!hasTeam ? (
        <div className="grid gap-6 md:grid-cols-2">
          <form
            className="space-y-4 rounded-3xl bg-slate-900/70 p-6 ring-1 ring-white/10"
            onSubmit={async (e) => {
              e.preventDefault();
              const ok = await t.createTeam(name, goal, displayName);
              if (ok) nav("/team");
            }}
          >
            <h2 className="font-display text-xl font-semibold text-white">创建队伍</h2>
            <label className="block text-sm text-slate-300">
              队伍名称
              <input
                className="mt-1 w-full rounded-xl border border-white/10 bg-slate-950/60 px-3 py-2 text-white outline-none ring-cyan-400/40 focus:ring-2"
                value={name}
                onChange={(e) => setName(e.target.value)}
              />
            </label>
            <label className="block text-sm text-slate-300">
              每日运动目标（全队一致）
              <textarea
                className="mt-1 min-h-[88px] w-full rounded-xl border border-white/10 bg-slate-950/60 px-3 py-2 text-white outline-none ring-cyan-400/40 focus:ring-2"
                value={goal}
                onChange={(e) => setGoal(e.target.value)}
              />
            </label>
            <label className="block text-sm text-slate-300">
              你的昵称
              <input
                required
                className="mt-1 w-full rounded-xl border border-white/10 bg-slate-950/60 px-3 py-2 text-white outline-none ring-cyan-400/40 focus:ring-2"
                placeholder="例如：阿杰"
                value={displayName}
                onChange={(e) => setDisplayName(e.target.value)}
              />
            </label>
            <button
              type="submit"
              disabled={t.busy}
              className="w-full rounded-xl bg-gradient-to-r from-cyan-400 to-sky-500 px-4 py-3 text-sm font-semibold text-slate-950 shadow-lg shadow-cyan-500/20 disabled:opacity-50"
            >
              {t.busy ? "处理中…" : "创建并进入"}
            </button>
          </form>

          <form
            className="space-y-4 rounded-3xl bg-slate-900/70 p-6 ring-1 ring-white/10"
            onSubmit={async (e) => {
              e.preventDefault();
              const ok = await t.joinTeam(joinCode, joinName);
              if (ok) nav("/team");
            }}
          >
            <h2 className="font-display text-xl font-semibold text-white">加入队伍</h2>
            <label className="block text-sm text-slate-300">
              邀请码（6 位）
              <input
                required
                className="mt-1 w-full rounded-xl border border-white/10 bg-slate-950/60 px-3 py-2 font-mono tracking-widest text-white outline-none ring-violet-400/40 focus:ring-2"
                value={joinCode}
                onChange={(e) => setJoinCode(e.target.value.toUpperCase())}
              />
            </label>
            <label className="block text-sm text-slate-300">
              你的昵称
              <input
                required
                className="mt-1 w-full rounded-xl border border-white/10 bg-slate-950/60 px-3 py-2 text-white outline-none ring-violet-400/40 focus:ring-2"
                placeholder="例如：小北"
                value={joinName}
                onChange={(e) => setJoinName(e.target.value)}
              />
            </label>
            <button
              type="submit"
              disabled={t.busy}
              className="w-full rounded-xl bg-gradient-to-r from-violet-400 to-fuchsia-500 px-4 py-3 text-sm font-semibold text-slate-950 shadow-lg shadow-fuchsia-500/20 disabled:opacity-50"
            >
              {t.busy ? "处理中…" : "加入并进入"}
            </button>
          </form>
        </div>
      ) : (
        <section className="rounded-3xl bg-slate-900/70 p-6 ring-1 ring-emerald-400/20">
          <p className="text-sm text-slate-300">
            你已在队伍中：
            <span className="font-semibold text-white"> {t.team?.name}</span> · 邀请码{" "}
            <span className="font-mono text-emerald-200">{t.team?.code}</span>
          </p>
          <div className="mt-4 flex flex-wrap gap-3">
            <Link
              className="rounded-full bg-cyan-500/90 px-4 py-2 text-sm font-semibold text-slate-950"
              to="/team"
            >
              进入队伍房间
            </Link>
            {!cloud ? (
              <button
                type="button"
                className="rounded-full bg-white/10 px-4 py-2 text-sm text-white ring-1 ring-white/15 hover:bg-white/15"
                onClick={() => {
                  t.leaveDemo();
                  nav("/", { replace: true });
                }}
              >
                重置演示数据
              </button>
            ) : null}
          </div>
        </section>
      )}

      <footer className="pb-8 text-center text-xs text-slate-600">
        说明以上述「打卡要求」「活动规则」为准；请妥善保护个人隐私。
      </footer>
    </div>
  );
}
