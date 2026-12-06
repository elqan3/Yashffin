import { createClient } from "@/lib/supabase/server";

export async function getSessionRole() {
  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();

  if (!user) return { user: null, role: null };

  // A user may have multiple roles (for example, patient + admin).
  // Read all assigned roles and apply a deterministic privilege priority.
  const { data: roleRows, error } = await supabase
    .from("user_roles")
    .select("role")
    .eq("user_id", user.id);

  if (error) {
    console.error("Failed to load user roles:", error.message);
    return { user, role: null };
  }

  const roles = (roleRows ?? []).map((row) => row.role as string);
  const role =
    (["admin", "doctor", "pharmacist", "patient"].find((candidate) =>
      roles.includes(candidate)
    ) as string | undefined) ?? null;

  return { user, role };
}
