import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
} from "react";
import type { CheckInSnapshot, MemberSnapshot, TeamSnapshot } from "../types";
import { createFreshDemo, loadDemo, saveDemo } from "../demo/demoPersistence";
import type { DemoPersist } from "../demo/demoTypes";
import { DEMO_MEMBER_IDS } from "../demo/demoTypes";
import { localDayString } from "../lib/dates";
import { isSupabaseConfigured, supabase } from "../lib/supabaseClient";
import { randomTeamCode } from "../lib/codes";

export type TeamSessionMode = "demo" | "cloud";

export type TeamSessionValue = {
  mode: TeamSessionMode;
  busy: boolean;
  error: string | null;
  self: { userId: string; displayName: string };
  team: TeamSnapshot | null;
  members: MemberSnapshot[];
  today: string;
  checkInsToday: CheckInSnapshot[];
  demoActiveSlot: number;
  demoSetSlot: (i: number) => void;
  refresh: () => Promise<void>;
  createTeam: (name: string, dailyGoal: string, displayName: string) => Promise<boolean>;
  joinTeam: (code: string, displayName: string) => Promise<boolean>;
  leaveDemo: () => void;
  checkInUpload: (file: File) => Promise<void>;
  feedPet: () => Promise<void>;
  adoptNextPet: () => Promise<void>;
};

const TeamSessionContext = createContext<TeamSessionValue | null>(null);

function fileToDataUrl(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    const r = new FileReader();
    r.onload = () => resolve(String(r.result));
    r.onerror = () => reject(new Error("无法读取文件"));
    r.readAsDataURL(file);
  });
}

function publicWorkoutUrl(path: string): string {
  const base = import.meta.env.VITE_SUPABASE_URL as string;
  return `${base}/storage/v1/object/public/workouts/${path}`;
}

export function TeamSessionProvider({ children }: { children: React.ReactNode }) {
  const mode: TeamSessionMode = isSupabaseConfigured() ? "cloud" : "demo";
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [tick, setTick] = useState(0);
  const today = useMemo(() => localDayString(), [tick]);

  const [cloudSelf, setCloudSelf] = useState<{ userId: string; displayName: string }>({
    userId: "",
    displayName: "",
  });
  const [cloudTeam, setCloudTeam] = useState<TeamSnapshot | null>(null);
  const [cloudMembers, setCloudMembers] = useState<MemberSnapshot[]>([]);
  const [cloudCheckIns, setCloudCheckIns] = useState<CheckInSnapshot[]>([]);

  const refresh = useCallback(async () => {
    setTick((n) => n + 1);
  }, []);

  useEffect(() => {
    if (mode !== "cloud" || !supabase) return;
    void (async () => {
      setBusy(true);
      setError(null);
      try {
        const { data: sess } = await supabase.auth.getSession();
        if (!sess.session) {
          const { error: e } = await supabase.auth.signInAnonymously();
          if (e) throw e;
        }
      } catch (e) {
        setError(e instanceof Error ? e.message : "匿名登录失败（请在 Supabase 启用 Anonymous）");
      } finally {
        setBusy(false);
      }
    })();
  }, [mode]);

  useEffect(() => {
    if (mode !== "cloud" || !supabase) return;
    void (async () => {
      setBusy(true);
      setError(null);
      try {
        const { data: sessionData } = await supabase.auth.getSession();
        const session = sessionData.session;
        if (!session) {
          setCloudTeam(null);
          setCloudMembers([]);
          setCloudCheckIns([]);
          return;
        }
        const uid = session.user.id;
        const { data: mem } = await supabase
          .from("team_members")
          .select("team_id, display_name")
          .eq("user_id", uid)
          .limit(1)
          .maybeSingle();

        if (!mem) {
          setCloudSelf({ userId: uid, displayName: "" });
          setCloudTeam(null);
          setCloudMembers([]);
          setCloudCheckIns([]);
          return;
        }

        setCloudSelf({ userId: uid, displayName: mem.display_name });

        const teamId = mem.team_id as string;
        const { data: teamRow, error: te } = await supabase
          .from("teams")
          .select("id, code, name, daily_goal, pet_growth, feed_stock, pets_completed")
          .eq("id", teamId)
          .single();
        if (te) throw te;

        setCloudTeam({
          id: teamRow.id,
          code: teamRow.code,
          name: teamRow.name,
          dailyGoal: teamRow.daily_goal,
          petGrowth: teamRow.pet_growth,
          feedStock: teamRow.feed_stock,
          petsCompleted: teamRow.pets_completed,
        });

        const { data: mems, error: me } = await supabase
          .from("team_members")
          .select("user_id, display_name")
          .eq("team_id", teamId)
          .order("joined_at", { ascending: true });
        if (me) throw me;
        setCloudMembers(
          (mems ?? []).map((m: { user_id: string; display_name: string }) => ({
            userId: m.user_id,
            displayName: m.display_name,
          })),
        );

        const day = localDayString();
        const { data: ins, error: ie } = await supabase
          .from("check_ins")
          .select("user_id, day, image_path")
          .eq("team_id", teamId)
          .eq("day", day);
        if (ie) throw ie;
        setCloudCheckIns(
          (ins ?? []).map((r: { user_id: string; day: string; image_path: string }) => ({
            userId: r.user_id,
            day: r.day,
            imageUrl: publicWorkoutUrl(r.image_path),
          })),
        );
      } catch (e) {
        setError(e instanceof Error ? e.message : "加载队伍失败");
        setCloudTeam(null);
        setCloudMembers([]);
        setCloudCheckIns([]);
      } finally {
        setBusy(false);
      }
    })();
  }, [mode, tick]);

  const value = useMemo<TeamSessionValue>(() => {
    if (mode === "demo") {
      const p = loadDemo();
      if (!p) {
        return {
          mode,
          busy,
          error,
          self: { userId: "", displayName: "" },
          team: null,
          members: [],
          today,
          checkInsToday: [],
          demoActiveSlot: 0,
          demoSetSlot: () => {},
          refresh,
          createTeam: async (name, dailyGoal, displayName) => {
            setBusy(true);
            setError(null);
            try {
              const next = createFreshDemo({ name, dailyGoal });
              const me = next.members[0]!;
              me.displayName = displayName.trim() || me.displayName;
              next.activeSlot = 0;
              saveDemo(next);
              await refresh();
              return true;
            } catch (e) {
              setError(e instanceof Error ? e.message : "创建失败");
              return false;
            } finally {
              setBusy(false);
            }
          },
          joinTeam: async (code, _displayName) => {
            const cur = loadDemo();
            if (cur && cur.code.toUpperCase() === code.trim().toUpperCase()) {
              setError(null);
              await refresh();
              return true;
            }
            setError("演示模式仅在当前浏览器保存一支队伍；多人组队请部署并配置 Supabase。");
            return false;
          },
          leaveDemo: () => {
            localStorage.removeItem("team_fit_pet_demo_v1");
            void refresh();
          },
          checkInUpload: async () => {},
          feedPet: async () => {},
          adoptNextPet: async () => {},
        };
      }

      const slot = Math.max(0, Math.min(3, p.activeSlot));
      const selfUser = p.members[slot]!;
      const team: TeamSnapshot = {
        id: "demo-local",
        code: p.code,
        name: p.name,
        dailyGoal: p.dailyGoal,
        petGrowth: p.petGrowth,
        feedStock: p.feedStock,
        petsCompleted: p.petsCompleted,
      };
      const members: MemberSnapshot[] = p.members.map((m) => ({
        userId: m.id,
        displayName: m.displayName,
      }));
      const map = p.checkIns[today] ?? {};
      const checkInsToday: CheckInSnapshot[] = Object.entries(map).map(([userId, imageUrl]) => ({
        userId,
        day: today,
        imageUrl,
      }));

      return {
        mode,
        busy,
        error,
        self: { userId: selfUser.id, displayName: selfUser.displayName },
        team,
        members,
        today,
        checkInsToday,
        demoActiveSlot: slot,
        demoSetSlot: (i: number) => {
          const ni = Math.max(0, Math.min(3, i));
          persistDemo((prev) => {
            const next = structuredClone(prev);
            next.activeSlot = ni;
            return next;
          });
          void refresh();
        },
        refresh,
        createTeam: async (name, dailyGoal, displayName) => {
          setBusy(true);
          setError(null);
          try {
            const next = createFreshDemo({ name, dailyGoal });
            const me = next.members[0]!;
            me.displayName = displayName.trim() || me.displayName;
            saveDemo(next);
            await refresh();
            return true;
          } catch (e) {
            setError(e instanceof Error ? e.message : "创建失败");
            return false;
          } finally {
            setBusy(false);
          }
        },
        joinTeam: async (code, _displayName) => {
          const cur = loadDemo();
          if (cur && cur.code.toUpperCase() === code.trim().toUpperCase()) {
            setError(null);
            await refresh();
            return true;
          }
          setError("演示模式无法通过邀请码加入他人设备上的队伍；请改用 Supabase 或在本机「创建队伍」。");
          return false;
        },
        leaveDemo: () => {
          localStorage.removeItem("team_fit_pet_demo_v1");
          void refresh();
        },
        checkInUpload: async (file: File) => {
          setBusy(true);
          setError(null);
          try {
            const dataUrl = await fileToDataUrl(file);
            const uid = selfUser.id;
            const day = localDayString();
            persistDemo((prev) => {
              const next: DemoPersist = structuredClone(prev);
              next.checkIns[day] ??= {};
              next.checkIns[day][uid] = dataUrl;
              const all = DEMO_MEMBER_IDS.every((id) => Boolean(next.checkIns[day]?.[id]));
              if (all && !next.rewardedDays.includes(day)) {
                next.feedStock += 1;
                next.rewardedDays.push(day);
              }
              return next;
            });
            await refresh();
          } catch (e) {
            setError(e instanceof Error ? e.message : "上传失败");
          } finally {
            setBusy(false);
          }
        },
        feedPet: async () => {
          persistDemo((prev) => {
            if (prev.feedStock <= 0 || prev.petGrowth >= 28) return prev;
            const next = structuredClone(prev);
            next.feedStock -= 1;
            next.petGrowth += 1;
            return next;
          });
          await refresh();
        },
        adoptNextPet: async () => {
          persistDemo((prev) => {
            if (prev.petGrowth < 28) return prev;
            const next = structuredClone(prev);
            next.petsCompleted += 1;
            next.petGrowth = 0;
            return next;
          });
          await refresh();
        },
      };
    }

    if (!supabase) {
      return {
        mode: "cloud",
        busy,
        error: error ?? "缺少 Supabase 配置",
        self: { userId: "", displayName: "" },
        team: null,
        members: [],
        today,
        checkInsToday: [],
        demoActiveSlot: 0,
        demoSetSlot: () => {},
        refresh,
        createTeam: async () => false,
        joinTeam: async () => false,
        leaveDemo: () => {},
        checkInUpload: async () => {},
        feedPet: async () => {},
        adoptNextPet: async () => {},
      };
    }

    return {
      mode: "cloud",
      busy,
      error,
      self: cloudSelf,
      team: cloudTeam,
      members: cloudMembers,
      today,
      checkInsToday: cloudCheckIns,
      demoActiveSlot: 0,
      demoSetSlot: () => {},
      refresh,
      createTeam: async (name, dailyGoal, displayName) => {
        if (!supabase) return false;
        setBusy(true);
        setError(null);
        try {
          const { data: sessionData } = await supabase.auth.getSession();
          const session = sessionData.session;
          if (!session) throw new Error("未登录");
          const uid = session.user.id;

          const { count, error: ce } = await supabase
            .from("team_members")
            .select("*", { head: true, count: "exact" })
            .eq("user_id", uid);
          if (ce) throw ce;
          if ((count ?? 0) > 0) throw new Error("你已在队伍中（MVP 暂不支持多队伍）");

          let code = randomTeamCode(6);
          for (let attempt = 0; attempt < 8; attempt++) {
            const { data: teamRow, error: ie } = await supabase
              .from("teams")
              .insert({
                code,
                name: name.trim() || "运动小队",
                daily_goal: dailyGoal.trim() || "每日 30 分钟中等强度运动",
              })
              .select("id")
              .single();
            if (!ie && teamRow) {
              const { error: je } = await supabase.from("team_members").insert({
                team_id: teamRow.id,
                user_id: uid,
                display_name: displayName.trim() || "新队员",
              });
              if (je) throw je;
              await refresh();
              return true;
            }
            if (ie && !String(ie.message).toLowerCase().includes("duplicate")) throw ie;
            code = randomTeamCode(6);
          }
          throw new Error("邀请码冲突过多，请重试");
        } catch (e) {
          setError(e instanceof Error ? e.message : "创建失败");
          return false;
        } finally {
          setBusy(false);
        }
      },
      joinTeam: async (code, displayName) => {
        if (!supabase) return false;
        setBusy(true);
        setError(null);
        try {
          const { data: sessionData } = await supabase.auth.getSession();
          const session = sessionData.session;
          if (!session) throw new Error("未登录");
          const uid = session.user.id;

          const { count, error: ce } = await supabase
            .from("team_members")
            .select("*", { head: true, count: "exact" })
            .eq("user_id", uid);
          if (ce) throw ce;
          if ((count ?? 0) > 0) throw new Error("你已在队伍中（MVP 暂不支持多队伍）");

          const { data: preview, error: pe } = await supabase.rpc("get_team_by_code", {
            c: code.trim(),
          });
          if (pe) throw pe;
          const row = Array.isArray(preview) ? preview[0] : preview;
          if (!row) throw new Error("邀请码不存在");
          if (Number(row.member_count) >= 4) throw new Error("队伍已满（四人上限）");

          const { error: je } = await supabase.from("team_members").insert({
            team_id: row.id,
            user_id: uid,
            display_name: displayName.trim() || "新队员",
          });
          if (je) throw je;
          await refresh();
          return true;
        } catch (e) {
          setError(e instanceof Error ? e.message : "加入失败");
          return false;
        } finally {
          setBusy(false);
        }
      },
      leaveDemo: () => {},
      checkInUpload: async (file: File) => {
        if (!supabase || !cloudTeam) return;
        setBusy(true);
        setError(null);
        try {
          const { data: sessionData } = await supabase.auth.getSession();
          const session = sessionData.session;
          if (!session) throw new Error("未登录");
          const uid = session.user.id;
          const day = localDayString();
          const ext = file.name.split(".").pop()?.slice(0, 8) || "jpg";
          const path = `${cloudTeam.id}/${uid}/${day}-${crypto.randomUUID().slice(0, 8)}.${ext}`;

          const { error: ue } = await supabase.storage.from("workouts").upload(path, file, {
            upsert: true,
            contentType: file.type || "image/jpeg",
          });
          if (ue) throw ue;

          const { error: ie } = await supabase.from("check_ins").insert({
            team_id: cloudTeam.id,
            user_id: uid,
            day,
            image_path: path,
          });
          if (ie) throw ie;
          await refresh();
        } catch (e) {
          setError(e instanceof Error ? e.message : "打卡失败");
        } finally {
          setBusy(false);
        }
      },
      feedPet: async () => {
        if (!supabase || !cloudTeam) return;
        setBusy(true);
        setError(null);
        try {
          const { data: t, error: fe } = await supabase
            .from("teams")
            .select("feed_stock, pet_growth")
            .eq("id", cloudTeam.id)
            .single();
          if (fe) throw fe;
          if (t.feed_stock <= 0 || t.pet_growth >= 28) return;

          const { error: ue } = await supabase
            .from("teams")
            .update({
              feed_stock: t.feed_stock - 1,
              pet_growth: t.pet_growth + 1,
            })
            .eq("id", cloudTeam.id);
          if (ue) throw ue;
          await refresh();
        } catch (e) {
          setError(e instanceof Error ? e.message : "喂食失败");
        } finally {
          setBusy(false);
        }
      },
      adoptNextPet: async () => {
        if (!supabase || !cloudTeam) return;
        setBusy(true);
        setError(null);
        try {
          const { data: t, error: fe } = await supabase
            .from("teams")
            .select("pet_growth, pets_completed")
            .eq("id", cloudTeam.id)
            .single();
          if (fe) throw fe;
          if (t.pet_growth < 28) return;

          const { error: ue } = await supabase
            .from("teams")
            .update({
              pets_completed: t.pets_completed + 1,
              pet_growth: 0,
            })
            .eq("id", cloudTeam.id);
          if (ue) throw ue;
          await refresh();
        } catch (e) {
          setError(e instanceof Error ? e.message : "操作失败");
        } finally {
          setBusy(false);
        }
      },
    };
  }, [mode, busy, error, today, refresh, tick, cloudSelf, cloudTeam, cloudMembers, cloudCheckIns]);

  return <TeamSessionContext.Provider value={value}>{children}</TeamSessionContext.Provider>;
}

function persistDemo(mut: (p: DemoPersist) => DemoPersist): void {
  const cur = loadDemo();
  if (!cur) return;
  saveDemo(mut(cur));
}

export function useTeamSession(): TeamSessionValue {
  const v = useContext(TeamSessionContext);
  if (!v) throw new Error("useTeamSession must be used within TeamSessionProvider");
  return v;
}
