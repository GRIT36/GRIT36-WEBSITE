let leaderboardRows = null;
let leaderboardLoading = false;
let leaderboardError = false;
let leaderboardRequest = null;

function leaderboardDate(value) {
  return value ? new Date(value).toLocaleString("nl-NL", { day: "numeric", month: "short", year: "numeric", hour: "2-digit", minute: "2-digit" }) : "—";
}

function leaderboardCategories(rows) {
  const completed = rows.filter(row => learningCountsAsScore(row) && Number(row.correct_count) >= 0);
  const isMath = row => String(row.list_id).startsWith("math:");
  const isTimed = row => /^math:[^:]+:timed60$/.test(String(row.list_id));
  const word = completed.filter(row => !/^(math|geo|science|reading):/.test(String(row.list_id)) && !/^sport week 1$/i.test(String(row.list_name || "").trim()) && String(row.list_name || "").trim() !== "🚀Test🚀" && Number(row.total_words) > 0);
  const math = completed.filter(row => isMath(row) && !isTimed(row) && Number(row.total_words) > 0);
  const timed = completed.filter(row => isTimed(row) && Number(row.answered_count) > 0);
  const accuracySort = (a, b) => (b.correct_count / b.total_words) - (a.correct_count / a.total_words) || learningElapsedMs(a) - learningElapsedMs(b) || new Date(b.ended_at) - new Date(a.ended_at);
  return [
    { key: "words", title: "✅ Leren", detail: "Hoogste percentage · daarna kortste tijd", rows: word.sort(accuracySort).slice(0, 3), score: row => `${Math.round(row.correct_count / row.total_words * 100)}% · ${row.correct_count}/${row.total_words}` },
    { key: "math", title: "🏁 Automatiseren", detail: "Hoogste percentage · daarna kortste tijd", rows: math.sort(accuracySort).slice(0, 3), score: row => `${Math.round(row.correct_count / row.total_words * 100)}% · ${row.correct_count}/${row.total_words}` },
    { key: "timed", title: "⏱️ Tijdtoets", detail: "Beste score in één minuut · meeste goede antwoorden", rows: timed.sort((a, b) => b.correct_count - a.correct_count || b.answered_count - a.answered_count || new Date(b.ended_at) - new Date(a.ended_at)).slice(0, 3), score: row => `${row.correct_count} goed · ${row.answered_count} beantwoord` }
  ];
}

function leaderboardContent() {
  if (leaderboardLoading) return `<p class="leaderboard-status">Ranglijst laden…</p>`;
  if (leaderboardError) return `<p class="leaderboard-status" role="status">Ranglijst kon niet worden geladen. Controleer je verbinding en probeer opnieuw.</p>`;
  if (!leaderboardRows) return `<p class="leaderboard-status">Nog geen gedeelde resultaten.</p>`;
  return `<div class="leaderboard-grid">${leaderboardCategories(leaderboardRows).map(category => `<section class="leaderboard-board"><h3>${category.title}</h3><p class="leaderboard-detail">${category.detail}</p>${category.rows.length ? `<ol>${category.rows.map((row, index) => `<li><span class="leaderboard-rank">${index + 1}</span><div class="leaderboard-person"><strong>${esc(learnerLabel(row.learner))}</strong><span>${esc(row.list_name)} · ${category.key === "timed" ? "1 min" : learningDurationLabel(row)}</span><time datetime="${esc(row.ended_at || row.started_at)}">${esc(leaderboardDate(row.ended_at || row.started_at))}</time></div><strong class="leaderboard-score">${category.score(row)}</strong></li>`).join("")}</ol>` : `<p class="leaderboard-empty">Nog geen afgeronde resultaten.</p>`}</section>`).join("")}</div>`;
}

function leaderboardPanel() {
  return `<section class="leaderboard-panel" aria-labelledby="leaderboardTitle"><div class="leaderboard-heading"><div><h2 id="leaderboardTitle">🏆 Ranglijst</h2><p class="leaderboard-detail">De drie hoogste afgeronde scores</p></div><button class="btn" id="refreshLeaderboard" type="button" ${leaderboardLoading ? "disabled" : ""}>↻ Vernieuwen</button></div><div id="leaderboardContent" aria-live="polite">${leaderboardContent()}</div></section>`;
}

async function loadLeaderboards(force = false) {
  if (leaderboardRequest || (leaderboardRows && !force)) return leaderboardRequest;
  leaderboardLoading = true;
  leaderboardError = false;
  updateLeaderboardPanel();
  leaderboardRequest = (async () => {
    try {
      const rows = [];
      for (let offset = 0; ; offset += 500) {
        const { data, error } = await db.from("learning_sessions")
          .select("id,learner,list_id,list_name,mode,started_at,ended_at,total_words,answered_count,correct_count,status")
          .eq("mode", "mc").eq("status", "completed")
          .order("ended_at", { ascending: false }).range(offset, offset + 499);
        if (error) throw error;
        rows.push(...data);
        if (data.length < 500) break;
      }
      const merged = new Map(rows.map(row => [row.id, row]));
      historyRows.forEach(row => { if (!merged.has(row.id)) merged.set(row.id, row); });
      historyPending.forEach(row => merged.set(row.id, row));
      leaderboardRows = [...merged.values()];
    } catch (error) {
      console.warn("Leaderboard could not be loaded:", error);
      leaderboardError = true;
    } finally {
      leaderboardLoading = false;
      leaderboardRequest = null;
      updateLeaderboardPanel();
    }
  })();
  return leaderboardRequest;
}

function updateLeaderboardPanel() {
  const content = document.getElementById("leaderboardContent");
  if (content) content.innerHTML = leaderboardContent();
  const refresh = document.getElementById("refreshLeaderboard");
  if (refresh) refresh.disabled = leaderboardLoading;
}

function leaderboardHandlers() {
  if (!document.getElementById("leaderboardContent")) return;
  document.getElementById("refreshLeaderboard")?.addEventListener("click", () => loadLeaderboards(true));
  loadLeaderboards();
}

function invalidateLeaderboardData() {
  leaderboardRows = null;
  leaderboardError = false;
}
