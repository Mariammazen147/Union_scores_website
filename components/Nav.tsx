import Link from "next/link";
import { getMe, isStaff, nameOf } from "@/lib/me";
import { logout } from "@/app/actions";

export async function Nav() {
  const me = await getMe();
  if (!me || me.must_change_password) return null;
  return (
    <nav className="nav">
      <Link href="/" className="logo">🏆 Union</Link>
      <div className="links">
        <Link href="/">Dashboard</Link>
        <Link href="/leaderboard">Leaderboard</Link>
        <Link href="/questions">Questions</Link>
        <Link href="/challenges">1v1</Link>
        <Link href="/halls">Halls</Link>
        <Link href="/interview">Interview prep</Link>
        {isStaff(me) && <Link href="/admin" className="staff-link">Admin/HR</Link>}
      </div>
      <div className="who">
        <Link href="/me" dir="auto">{nameOf(me)}</Link>
        <form action={logout}><button className="btn-link">Sign out</button></form>
      </div>
    </nav>
  );
}
