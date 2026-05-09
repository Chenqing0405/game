import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { loadDemo } from "../demo/demoPersistence";
import { isSupabaseConfigured, supabase } from "../lib/supabaseClient";
import type { LeaderboardSnapshot } from "../types";

const DEMO_SEED: LeaderboardSnapshot[] = [
  {
    teamId: "seed-1",
    teamName: "自律会（示例）",
    petsCompleted: 2,
    petGrowth: 10,
    memberCount: 4,
  },
  {
    teamId: "seed-2",
    teamName: "夜跑联盟（示例）",
    petsCompleted: 1,
    petGrowth: 21,
    memberCount: 4,
  },
  {
    teamId: "seed-3",
    teamName: "举铁萌新（示例）",
    petsCompleted: 0,
    petGrowth: 7,
    memberCount: 4,
  },
];

export default function Rank() {
  const [rows, setRows] = useState<LeaderboardSnapshot[]>([]);
  const [err, setErr] = useState<string | null>(null);

  useEffect(() => {
    const cloud = isSupabaseConfigured();
    if (cloud && supabase) {
      void (async () => {
        setErr(null);
        const { data, error } = await supabase.rpc("leaderboard_teams");
        if (error) {
          setErr(error.message);
          setRows([]);
          return;
        }
        const list = (Array.isArray(data) ? data : []) as {
          team_id: string;
          team_name: string;
          pets_completed: number;
          pet_growth: number;
          member_count: number;
        }[];
        setRows(
          list.map((r) => ({
            teamId: r.team_id,
            teamName: r.team_name,
            petsCompleted: r.pets_completed,
            petGrowth: r.pet_growth,
            memberCount: r.member_count,
          })),
        );
      })();
      return;
    }

    const p = loadDemo();
    const mine: LeaderboardSnapshot | null = p
      ? {
          teamId: "local-you",
          teamName: p.name,
          petsCompleted: p.petsCompleted,
          petGrowth: p.petGrowth,
          memberCount: p.members.length,
        }
      : null;
    const merged = [...DEMO_SEED, ...(mine ? [mine] : [])].sort((a, b) => {
      if (b.petsCompleted !== a.petsCompleted) return b.petsCompleted - a.petsCompleted;
      if (b.petGrowth !== a.petGrowth) return b.petGrowth - a.petGrowth;
      return a.teamName.localeCompare(b.teamName);
    });
    setRows(merged);
  }, []);

  return (
    <div className="mx-auto max-w-3xl px-4 py-8">
      <nav className="mb-6 text-sm">
        <Link className="text-cyan-300 hover:text-cyan-200" to="/">
          ← 首页
        </Link>
        <span className="mx-2 text-slate-600">/</span>
        <Link className="text-cyan-300 hover:text-cyan-200" to="/team">
          队伍
        </Link>
      </nav>

      <h1 className="font-display text-3xl font-semibold text-white">社交排行榜</h1>
      <p className="mt-2 text-sm text-slate-400">
        按「已养成宠物数量」优先，其次「当前宠物成长点」排序（云端为全站数据；演示模式含示例队伍）。
      </p>

      {err ? (
        <div className="mt-4 rounded-xl border border-rose-500/40 bg-rose-950/40 px-3 py-2 text-sm text-rose-100">
          {err}
        </div>
      ) : null}

      <div className="mt-6 overflow-hidden rounded-2xl ring-1 ring-white/10">
        <table className="w-full border-collapse text-left text-sm">
          <thead className="bg-slate-900/90 text-xs uppercase tracking-wide text-slate-400">
            <tr>
              <th className="px-4 py-3">#</th>
              <th className="px-4 py-3">队伍</th>
              <th className="px-4 py-3">养成宠物</th>
              <th className="px-4 py-3">当前成长</th>
              <th className="px-4 py-3">人数</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-white/5 bg-slate-950/40">
            {rows.length === 0 ? (
              <tr>
                <td colSpan={5} className="px-4 py-8 text-center text-slate-500">
                  暂无数据。创建队伍并开始打卡后会出现在云端榜。
                </td>
              </tr>
            ) : (
              rows.map((r, i) => (
                <tr key={r.teamId} className="hover:bg-white/5">
                  <td className="px-4 py-3 text-slate-500">{i + 1}</td>
                  <td className="px-4 py-3 font-medium text-white">{r.teamName}</td>
                  <td className="px-4 py-3 text-cyan-200">{r.petsCompleted}</td>
                  <td className="px-4 py-3 text-slate-200">{r.petGrowth} / 28</td>
                  <td className="px-4 py-3 text-slate-400">{r.memberCount}</td>
                </tr>
              ))
            )}
          </tbody>
        </table>
      </div>
    </div>
  );
}
