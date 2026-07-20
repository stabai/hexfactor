import { useGetMyDashboard, useGetMyRecentUnlocks } from "@workspace/api-client-react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { BarChart, Bar, XAxis, YAxis, Tooltip, ResponsiveContainer } from "recharts";
import { Link } from "wouter";
import { Skeleton } from "@/components/ui/skeleton";
import { CalendarDays, CheckCircle2, Film, Image as ImageIcon, LayoutGrid, Timer } from "lucide-react";

function getMediaUrl(url: string, basePath: string) {
  if (url.startsWith("/objects/")) {
    return `${basePath}/api/storage${url}`;
  }
  return url;
}

export default function Dashboard() {
  const basePath = import.meta.env.BASE_URL.replace(/\/$/, "");
  const { data: dashboard, isPending: dashPending } = useGetMyDashboard();
  const { data: unlocks, isPending: unlocksPending } = useGetMyRecentUnlocks();

  return (
    <div className="container max-w-6xl py-8 px-4 space-y-10">
      <div>
        <h1 className="text-4xl font-black font-fredoka text-foreground">Dashboard</h1>
        <p className="text-muted-foreground mt-1 text-lg">Track your progress and recent discoveries.</p>
      </div>

      {dashPending ? (
        <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 gap-4">
          {[1,2,3,4,5,6].map(i => <Skeleton key={i} className="h-32 rounded-3xl" />)}
        </div>
      ) : dashboard ? (
        <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 gap-6">
          <StatCard 
            title="Boards Solved" 
            value={dashboard.totalCompletedBoards} 
            icon={<LayoutGrid className="h-6 w-6 text-primary" />}
            colorClass="bg-primary/10 border-primary/20 text-primary"
          />
          <StatCard 
            title="Frames Unlocked" 
            value={dashboard.totalUnlockedFrames} 
            icon={<ImageIcon className="h-6 w-6 text-secondary" />}
            colorClass="bg-secondary/10 border-secondary/20 text-secondary"
          />
          <StatCard 
            title="Flipbooks Completed" 
            value={dashboard.completedFlipbooks} 
            icon={<CheckCircle2 className="h-6 w-6 text-green-500" />}
            colorClass="bg-green-500/10 border-green-500/20 text-green-600"
          />
          <StatCard 
            title="In Progress" 
            value={dashboard.inProgressFlipbooks} 
            icon={<Film className="h-6 w-6 text-accent" />}
            colorClass="bg-accent/10 border-accent/20 text-accent-foreground"
          />
          <StatCard 
            title="Avg Time / Board" 
            value={`${Math.round(dashboard.averageBoardSeconds)}s`} 
            icon={<Timer className="h-6 w-6 text-purple-500" />}
            colorClass="bg-purple-500/10 border-purple-500/20 text-purple-600"
          />
          <StatCard 
            title="Last 7 Days Avg" 
            value={`${Math.round(dashboard.recentAverageBoardSeconds)}s`} 
            icon={<CalendarDays className="h-6 w-6 text-blue-500" />}
            colorClass="bg-blue-500/10 border-blue-500/20 text-blue-600"
          />
        </div>
      ) : null}

      <div className="grid lg:grid-cols-3 gap-8">
        <Card className="lg:col-span-2 rounded-3xl border-2 shadow-sm">
          <CardHeader>
            <CardTitle className="font-fredoka text-2xl">Weekly Activity</CardTitle>
          </CardHeader>
          <CardContent className="h-[300px]">
            {dashboard && dashboard.weekly.length > 0 ? (
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={dashboard.weekly}>
                  <XAxis 
                    dataKey="weekStart" 
                    tickFormatter={(val) => {
                      const d = new Date(val);
                      return `${d.getMonth()+1}/${d.getDate()}`;
                    }}
                    axisLine={false}
                    tickLine={false}
                    tick={{fontFamily: 'Nunito', fontWeight: 600, fill: 'hsl(var(--muted-foreground))'}}
                  />
                  <YAxis 
                    axisLine={false}
                    tickLine={false}
                    tick={{fontFamily: 'Nunito', fontWeight: 600, fill: 'hsl(var(--muted-foreground))'}}
                  />
                  <Tooltip 
                    cursor={{fill: 'hsl(var(--muted)/0.5)'}}
                    contentStyle={{borderRadius: '12px', border: '2px solid hsl(var(--border))', fontWeight: 'bold'}}
                  />
                  <Bar dataKey="boardsCompleted" name="Boards" fill="hsl(var(--primary))" radius={[6, 6, 0, 0]} />
                </BarChart>
              </ResponsiveContainer>
            ) : (
              <div className="h-full flex items-center justify-center text-muted-foreground font-medium">
                Not enough data yet. Play some boards!
              </div>
            )}
          </CardContent>
        </Card>

        <Card className="rounded-3xl border-2 shadow-sm flex flex-col">
          <CardHeader>
            <CardTitle className="font-fredoka text-2xl">Recent Unlocks</CardTitle>
          </CardHeader>
          <CardContent className="flex-1 overflow-y-auto pr-2 space-y-4 max-h-[300px]">
            {unlocksPending ? (
              [1,2,3].map(i => <Skeleton key={i} className="h-16 w-full rounded-xl" />)
            ) : unlocks && unlocks.length > 0 ? (
              unlocks.map((u) => (
                <Link key={u.frameId} href={`/flipbooks/${u.flipbookId}`}>
                  <div className="flex items-center gap-4 p-3 rounded-xl hover:bg-muted/50 transition-colors cursor-pointer border border-transparent hover:border-border">
                    <div className="h-14 w-14 rounded-lg bg-muted border overflow-hidden flex-shrink-0 relative">
                      {u.mediaType === 'video' ? (
                        <video src={getMediaUrl(u.mediaUrl, basePath)} className="w-full h-full object-cover" />
                      ) : (
                        <img src={getMediaUrl(u.mediaUrl, basePath)} alt="" className="w-full h-full object-cover" />
                      )}
                    </div>
                    <div className="flex-1 min-w-0">
                      <p className="font-bold text-foreground truncate">{u.name}</p>
                      <p className="text-xs text-muted-foreground truncate">{u.flipbookName}</p>
                    </div>
                  </div>
                </Link>
              ))
            ) : (
              <div className="py-8 text-center text-muted-foreground font-medium text-sm">
                No unlocks yet. Keep playing!
              </div>
            )}
          </CardContent>
        </Card>
      </div>
    </div>
  );
}

function StatCard({ title, value, icon, colorClass }: { title: string, value: string | number, icon: React.ReactNode, colorClass: string }) {
  return (
    <Card className={`rounded-3xl border-2 shadow-sm overflow-hidden ${colorClass}`}>
      <CardContent className="p-6 flex items-center justify-between">
        <div>
          <p className="text-sm font-bold opacity-80 uppercase tracking-wider mb-1">{title}</p>
          <p className="text-4xl font-black font-fredoka">{value}</p>
        </div>
        <div className="h-12 w-12 rounded-full bg-background/50 flex items-center justify-center shadow-inner">
          {icon}
        </div>
      </CardContent>
    </Card>
  );
}
