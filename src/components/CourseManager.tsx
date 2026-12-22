import { confirmDialog, promptDialog } from "@/lib/dialogs";
import { useEffect, useState } from "react";
import { supabase } from "@/integrations/supabase/client";
import { Card } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Switch } from "@/components/ui/switch";
import { Badge } from "@/components/ui/badge";
import { GraduationCap, Plus, Trash2, Loader2 } from "lucide-react";
import { toast } from "@/hooks/use-toast";

interface Course {
  id: string;
  name: string;
  display_order: number;
  active: boolean;
}

/**
 * Coordinator-managed list of courses shown as card-based selection on the
 * public registration form. Active courses appear instantly on /register;
 * inactive ones stay hidden without losing history.
 */
const CourseManager = () => {
  const [courses, setCourses] = useState<Course[]>([]);
  const [loading, setLoading] = useState(true);
  const [newName, setNewName] = useState("");
  const [adding, setAdding] = useState(false);

  const load = async () => {
    setLoading(true);
    const { data, error } = await supabase
      .from("courses" as any)
      .select("id, name, display_order, active")
      .order("display_order", { ascending: true });
    setLoading(false);
    if (error) { toast({ title: "Could not load courses", description: error.message, variant: "destructive" }); return; }
    setCourses((data as any[]) || []);
  };

  useEffect(() => { load(); }, []);

  const addCourse = async () => {
    const name = newName.trim();
    if (!name) return;
    setAdding(true);
    const nextOrder = courses.length ? Math.max(...courses.map((c) => c.display_order)) + 1 : 0;
    const { error } = await supabase.from("courses" as any).insert({ name, display_order: nextOrder, active: true });
    setAdding(false);
    if (error) { toast({ title: "Could not add course", description: error.message, variant: "destructive" }); return; }
    setNewName("");
    toast({ title: "Course added", description: name });
    load();
  };

  const toggleActive = async (course: Course, active: boolean) => {
    const { error } = await supabase.from("courses" as any).update({ active }).eq("id", course.id);
    if (error) { toast({ title: "Could not update", description: error.message, variant: "destructive" }); return; }
    setCourses((prev) => prev.map((c) => (c.id === course.id ? { ...c, active } : c)));
  };

  const removeCourse = async (course: Course) => {
    if (!await confirmDialog(`Remove "${course.name}" from the registration form?`)) return;
    const { error } = await supabase.from("courses" as any).delete().eq("id", course.id);
    if (error) { toast({ title: "Could not delete", description: error.message, variant: "destructive" }); return; }
    setCourses((prev) => prev.filter((c) => c.id !== course.id));
    toast({ title: "Course removed", description: course.name });
  };

  return (
    <Card className="p-6 space-y-5 border-primary/30 bg-card/60">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-3">
          <GraduationCap className="h-5 w-5 text-primary" />
          <div>
            <h3 className="font-bold">Registration Courses</h3>
            <p className="text-xs text-muted-foreground">These appear as selectable cards on the registration form.</p>
          </div>
        </div>
        <Badge variant="secondary">{courses.filter((c) => c.active).length} active</Badge>
      </div>

      <div className="flex flex-col gap-2 sm:flex-row">
        <Input
          value={newName}
          onChange={(e) => setNewName(e.target.value)}
          placeholder="e.g. B.Tech CSE (AI & ML)"
          onKeyDown={(e) => { if (e.key === "Enter") { e.preventDefault(); addCourse(); } }}
        />
        <Button onClick={addCourse} disabled={adding || !newName.trim()}>
          {adding ? <Loader2 className="mr-2 h-4 w-4 animate-spin" /> : <Plus className="mr-2 h-4 w-4" />}
          Add course
        </Button>
      </div>

      {loading ? (
        <div className="flex items-center gap-2 text-sm text-muted-foreground"><Loader2 className="h-4 w-4 animate-spin" /> Loading…</div>
      ) : courses.length === 0 ? (
        <p className="rounded-xl border border-dashed border-border bg-background/40 p-4 text-center text-sm text-muted-foreground">
          No courses yet — the registration form will fall back to a free-text field until you add some.
        </p>
      ) : (
        <div className="space-y-2">
          {courses.map((course) => (
            <div
              key={course.id}
              className={`flex items-center justify-between gap-3 rounded-xl border px-4 py-3 transition-colors ${
                course.active ? "border-primary/25 bg-primary/5" : "border-border bg-background/40 opacity-60"
              }`}
            >
              <div className="flex items-center gap-3 min-w-0">
                <span className="truncate text-sm font-semibold">{course.name}</span>
                {!course.active && <Badge variant="outline" className="text-[10px]">hidden</Badge>}
              </div>
              <div className="flex items-center gap-3 shrink-0">
                <Switch
                  checked={course.active}
                  onCheckedChange={(v) => toggleActive(course, v)}
                  aria-label={`Toggle ${course.name}`}
                />
                <Button variant="ghost" size="icon" onClick={() => removeCourse(course)} aria-label={`Delete ${course.name}`}>
                  <Trash2 className="h-4 w-4 text-destructive" />
                </Button>
              </div>
            </div>
          ))}
        </div>
      )}
    </Card>
  );
};

export default CourseManager;
