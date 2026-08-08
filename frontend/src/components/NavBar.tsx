import { NavLink } from "react-router-dom";

export default function NavBar() {
  return (
    <header className="navbar">
      <span className="navbar-title">通知リマインダー</span>
      <nav className="navbar-links">
        <NavLink to="/" end className={({ isActive }) => (isActive ? "active" : "")}>
          イベント
        </NavLink>
        <NavLink to="/channels" className={({ isActive }) => (isActive ? "active" : "")}>
          通知先
        </NavLink>
      </nav>
    </header>
  );
}
