import { useEffect, useMemo, useState } from "react";
import { api } from "./api.js";
import { haptic, initTelegram, initData, theme } from "./telegram.js";
import { materialText, pieceAt } from "./chessDisplay.js";
import { PhaserBoard } from "./PhaserBoard.jsx";

function Card({ children, className = "" }) {
  return <section className={`rounded-3xl border border-white/10 bg-white/[0.06] p-4 shadow-xl backdrop-blur ${className}`}>{children}</section>;
}

function Button({ children, onClick, variant = "primary", disabled = false }) {
  const styles = variant === "ghost"
    ? "border border-white/10 bg-white/10 text-white"
    : variant === "danger"
      ? "bg-rose-500 text-white"
      : "bg-emerald-400 text-emerald-950";
  return <button disabled={disabled} onClick={onClick} className={`w-full rounded-2xl px-4 py-3 font-bold active:scale-[0.99] disabled:cursor-not-allowed disabled:opacity-50 ${styles}`}>{children}</button>;
}

function Empty({ title, body, action }) {
  return <Card><div className="py-8 text-center"><div className="text-lg font-black">{title}</div><p className="mt-2 text-sm text-slate-300">{body}</p>{action && <div className="mt-4">{action}</div>}</div></Card>;
}

function ErrorBox({ error, onRetry }) {
  if (!error) return null;
  return <Card className="border-rose-400/30 bg-rose-500/10"><div className="font-bold text-rose-100">Something needs attention</div><p className="mt-1 text-sm text-rose-100/80">{error}</p>{onRetry && <div className="mt-3"><Button variant="ghost" onClick={onRetry}>Try again</Button></div>}</Card>;
}

function Header({ screen, setScreen }) {
  return <div className="sticky top-0 z-10 -mx-4 mb-4 border-b border-white/10 bg-slate-950/75 px-4 py-3 backdrop-blur"><div className="mx-auto flex max-w-xl items-center justify-between gap-3"><button onClick={() => setScreen("home")} className="min-h-0 rounded-xl px-0 text-left"><div className="text-xl font-black">Chess</div><div className="text-xs text-slate-400">Telegram Game</div></button><div className="rounded-full bg-white/10 px-3 py-1 text-xs font-bold capitalize text-slate-200">{screen}</div></div></div>;
}

function Home({ setScreen, refresh, games }) {
  return <div className="space-y-4"><Card><div className="text-2xl font-black leading-tight">Play chess inside Telegram</div><p className="mt-2 text-sm text-slate-300">Challenge a friend, play the in-process computer, track moves, and keep your history synced.</p><div className="mt-5 grid grid-cols-2 gap-3"><Button onClick={() => setScreen("new")}>New Game</Button><Button variant="ghost" onClick={() => setScreen("games")}>Active Games</Button></div></Card>{games.length ? <Card><div className="mb-3 font-black">Continue playing</div><div className="space-y-2">{games.slice(0, 3).map((g) => <button key={g.gameId} onClick={() => setScreen(`game:${g.gameId}`)} className="flex w-full items-center justify-between rounded-2xl bg-white/10 p-3 text-left"><span><span className="block font-bold">{g.mode === "computer" ? "Vs Computer" : "PvP Game"}</span><span className="text-xs text-slate-300">{g.gameId} · turn {g.currentTurn}</span></span><span className="text-sm">Open</span></button>)}</div></Card> : <Empty title="No active games" body="Start a computer game or create a challenge invite." action={<Button onClick={() => setScreen("new")}>Start now</Button>} />}<div className="grid grid-cols-2 gap-3"><Button variant="ghost" onClick={() => setScreen("history")}>Recent Games</Button><Button variant="ghost" onClick={() => setScreen("stats")}>Stats</Button><Button variant="ghost" onClick={() => setScreen("help")}>Help</Button><Button variant="ghost" onClick={refresh}>Refresh</Button></div></div>;
}

function NewGame({ setScreen, setError }) {
  const [difficulty, setDifficulty] = useState("medium");
  const [color, setColor] = useState("white");
  const [loading, setLoading] = useState(false);

  async function startComputer() {
    setLoading(true);
    setError("");
    try {
      const res = await api.computer({ difficulty, color });
      haptic("success");
      setScreen(`game:${res.game.gameId}`);
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  }

  async function challenge() {
    setLoading(true);
    setError("");
    try {
      const res = await api.challenge();
      haptic("success");
      setScreen(`lobby:${res.game.gameId}`);
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  }

  return <div className="space-y-4"><Card><div className="text-xl font-black">Computer Game</div><p className="mt-1 text-sm text-slate-300">Choose color and difficulty. The engine runs in this Node service.</p><div className="mt-4 grid grid-cols-3 gap-2">{["easy", "medium", "hard"].map((d) => <button key={d} onClick={() => setDifficulty(d)} className={`rounded-2xl p-3 font-bold capitalize ${difficulty === d ? "bg-emerald-400 text-emerald-950" : "bg-white/10"}`}>{d}</button>)}</div><div className="mt-3 grid grid-cols-3 gap-2">{["white", "black", "random"].map((c) => <button key={c} onClick={() => setColor(c)} className={`rounded-2xl p-3 font-bold capitalize ${color === c ? "bg-sky-400 text-sky-950" : "bg-white/10"}`}>{c}</button>)}</div><div className="mt-4"><Button disabled={loading} onClick={startComputer}>{loading ? "Starting..." : "Play Computer"}</Button></div></Card><Card><div className="text-xl font-black">Player vs Player</div><p className="mt-1 text-sm text-slate-300">Create a lobby link and share it in a private chat or group. Only the two participants can move.</p><div className="mt-4"><Button disabled={loading} variant="ghost" onClick={challenge}>{loading ? "Creating..." : "Create Challenge"}</Button></div></Card></div>;
}

function Lobby({ id, setScreen, setError }) {
  const invite = `${location.origin}/app?challenge=${encodeURIComponent(id)}`;
  async function join() {
    try {
      const res = await api.join(id);
      setScreen(`game:${res.game.gameId}`);
    } catch (err) {
      setError(err.message);
    }
  }
  return <div className="space-y-4"><Card><div className="text-xl font-black">PvP Lobby</div><p className="mt-2 text-sm text-slate-300">Share this invite. If you created it, send the link to another Telegram user. If you received it, join below.</p><div className="mt-4 break-all rounded-2xl bg-black/20 p-3 text-xs text-slate-200">{invite}</div><div className="mt-4 grid gap-3"><Button onClick={join}>Join Challenge</Button><Button variant="ghost" onClick={() => navigator.clipboard?.writeText(invite)}>Copy Link</Button></div></Card></div>;
}

function GameScreen({ id, setScreen, setError }) {
  const [game, setGame] = useState(null);
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);
  const [selected, setSelected] = useState("");
  const [promotion, setPromotion] = useState("q");

  async function load() {
    try {
      const res = await api.game(id);
      setGame(res.game);
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    load();
    const t = setInterval(load, 3000);
    return () => clearInterval(t);
  }, [id]);

  const legalTargets = useMemo(() => (game?.legalMoves || []).filter((m) => m.from === selected).map((m) => m.to), [game, selected]);

  async function squareTap(square) {
    if (!game || busy || game.status !== "active") return;
    const piece = pieceAt(game.fen, square);
    const ownPiece = game.viewerSide === "white" ? piece && piece === piece.toUpperCase() : piece && piece === piece.toLowerCase();

    if (!selected) {
      if (ownPiece) setSelected(square);
      return;
    }

    if (selected === square) {
      setSelected("");
      return;
    }

    if (ownPiece) {
      setSelected(square);
      return;
    }

    if (!legalTargets.includes(square)) return;

    setBusy(true);
    try {
      const res = await api.move(game.gameId, { from: selected, to: square, promotion });
      setGame(res.game);
      setSelected("");
      haptic("success");
    } catch (err) {
      setError(err.message);
      haptic("error");
    } finally {
      setBusy(false);
    }
  }

  async function resign() {
    if (!confirm("Resign this game?")) return;
    setBusy(true);
    try {
      const res = await api.resign(game.gameId);
      setGame(res.game);
    } catch (err) {
      setError(err.message);
    } finally {
      setBusy(false);
    }
  }

  async function drawAction() {
    setBusy(true);
    try {
      const res = game.drawOfferByUserId && game.drawOfferByUserId !== String(window.Telegram?.WebApp?.initDataUnsafe?.user?.id || "")
        ? await api.acceptDraw(game.gameId)
        : await api.offerDraw(game.gameId);
      setGame(res.game);
    } catch (err) {
      setError(err.message);
    } finally {
      setBusy(false);
    }
  }

  if (loading) return <Empty title="Loading board" body="Fetching the latest position..." />;
  if (!game) return <Empty title="Game not found" body="This link may be invalid or expired." />;

  const over = game.status === "completed";

  return <div className="space-y-4"><Card><div className="flex items-start justify-between gap-3"><div><div className="text-lg font-black">{game.mode === "computer" ? `Vs Computer ${game.difficulty}` : "PvP Game"}</div><div className="text-xs text-slate-300">{game.gameId}</div></div><button onClick={() => setScreen("home")} className="min-h-0 rounded-xl bg-white/10 px-3 py-2 text-sm font-bold">Dashboard</button></div><div className="mt-3 grid grid-cols-2 gap-2 text-sm"><div className="rounded-2xl bg-white/10 p-3">Turn: <b>{game.currentTurn}</b></div><div className="rounded-2xl bg-white/10 p-3">Status: <b>{game.boardStatus}</b></div><div className="rounded-2xl bg-white/10 p-3">You: <b>{game.viewerSide || "spectator"}</b></div><div className="rounded-2xl bg-white/10 p-3">{materialText(game.fen)}</div></div></Card><PhaserBoard game={game} selected={selected} legalTargets={legalTargets} onSquare={squareTap} />{busy && <Card><div className="text-center font-bold">Updating game...</div></Card>}<Card><div className="mb-2 font-black">Promotion</div><div className="grid grid-cols-4 gap-2">{["q", "r", "b", "n"].map((p) => <button key={p} onClick={() => setPromotion(p)} className={`rounded-2xl p-3 font-black uppercase ${promotion === p ? "bg-emerald-400 text-emerald-950" : "bg-white/10"}`}>{p}</button>)}</div></Card><Card><div className="mb-2 font-black">Move History</div>{game.sanMoves.length ? <div className="max-h-36 overflow-auto rounded-2xl bg-black/20 p-3 text-sm leading-7">{game.pgn}</div> : <p className="text-sm text-slate-300">No moves yet.</p>}</Card>{over ? <Card><div className="text-xl font-black">Game Over</div><p className="mt-2 text-sm text-slate-300">Result: {game.result || "completed"}. Reason: {game.terminationReason || game.drawReason || "game over"}.</p><div className="mt-4"><Button onClick={() => setScreen("new")}>Play Again</Button></div></Card> : <div className="grid grid-cols-2 gap-3"><Button variant="ghost" disabled={busy} onClick={drawAction}>{game.drawOfferByUserId ? "Accept/Offer Draw" : "Offer Draw"}</Button><Button variant="danger" disabled={busy} onClick={resign}>Resign</Button></div>}</div>;
}

function ListScreen({ title, items, empty, setScreen }) {
  if (!items.length) return <Empty title={empty} body="There is nothing to show yet." />;
  return <div className="space-y-3"><div className="text-xl font-black">{title}</div>{items.map((g) => <button key={g.gameId} onClick={() => setScreen(`game:${g.gameId}`)} className="w-full rounded-3xl border border-white/10 bg-white/[0.06] p-4 text-left"><div className="font-black">{g.mode === "computer" ? "Computer Game" : "PvP Game"}</div><div className="mt-1 text-sm text-slate-300">{g.gameId} · {g.status} · {g.result || `turn ${g.currentTurn}`}</div></button>)}</div>;
}

function Stats({ stats }) {
  return <Card><div className="text-xl font-black">Player Stats</div><div className="mt-4 grid grid-cols-2 gap-3">{[["Games", stats.gamesPlayed], ["Wins", stats.wins], ["Losses", stats.losses], ["Draws", stats.draws]].map(([k, v]) => <div key={k} className="rounded-2xl bg-white/10 p-4"><div className="text-2xl font-black">{v || 0}</div><div className="text-sm text-slate-300">{k}</div></div>)}</div></Card>;
}

function Help() {
  return <div className="space-y-4"><Card><div className="text-xl font-black">How to play</div><p className="mt-2 text-sm leading-6 text-slate-300">Tap one of your pieces to see legal move hints, then tap a destination square. Promotion uses the selected piece below the board. All moves are checked on the server.</p></Card><Card><div className="font-black">Screens</div><p className="mt-2 text-sm leading-6 text-slate-300">Home, New Game, PvP Lobby, Active Board, Move History, Game Over Summary, Recent Games, Stats, and Help are available in this Mini App.</p></Card></div>;
}

export default function App() {
  const [screen, setScreen] = useState(new URLSearchParams(location.search).get("screen") || (new URLSearchParams(location.search).get("challenge") ? `lobby:${new URLSearchParams(location.search).get("challenge")}` : "home"));
  const [games, setGames] = useState([]);
  const [history, setHistory] = useState([]);
  const [stats, setStats] = useState({});
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(true);
  const tgTheme = theme();

  async function refresh() {
    setError("");
    try {
      await api.me();
      const [g, h, s] = await Promise.all([api.games(), api.history(), api.stats()]);
      setGames(g.games || []);
      setHistory(h.games || []);
      setStats(s.stats || {});
    } catch (err) {
      setError(initData() ? err.message : "Open this app from Telegram so secure initData can be verified.");
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    initTelegram();
    refresh();
  }, []);

  let body = null;
  if (loading) body = <Empty title="Loading" body="Preparing your chess dashboard..." />;
  else if (screen === "home") body = <Home setScreen={setScreen} refresh={refresh} games={games} />;
  else if (screen === "new") body = <NewGame setScreen={setScreen} setError={setError} />;
  else if (screen.startsWith("lobby:")) body = <Lobby id={screen.slice(6)} setScreen={setScreen} setError={setError} />;
  else if (screen.startsWith("game:")) body = <GameScreen id={screen.slice(5)} setScreen={setScreen} setError={setError} />;
  else if (screen === "games") body = <ListScreen title="Active Games" items={games} empty="No active games" setScreen={setScreen} />;
  else if (screen === "history") body = <ListScreen title="Recent Games" items={history} empty="No completed games" setScreen={setScreen} />;
  else if (screen === "stats") body = <Stats stats={stats} />;
  else if (screen === "help") body = <Help />;

  return <main style={{ background: tgTheme.bg, color: tgTheme.text }} className="min-h-screen bg-[radial-gradient(circle_at_top,_rgba(34,197,94,0.18),_transparent_34%),linear-gradient(180deg,#0f172a,#020617)]"><Header screen={screen.split(":")[0]} setScreen={setScreen} /><div className="mx-auto max-w-xl space-y-4 px-4 pb-8"><ErrorBox error={error} onRetry={refresh} />{body}</div></main>;
}
