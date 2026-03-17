import { supabase } from "./supabase.js";

const params    = new URLSearchParams(location.search);
const alunoId   = params.get("id");
const statusEl  = document.getElementById("status");
const selectEx  = document.getElementById("selectEx");
const chartArea = document.getElementById("chartArea");
const ctx       = document.getElementById("chart").getContext("2d");
let chart = null;

document.getElementById("voltar").onclick = e => { e.preventDefault(); history.back(); };

function showStatus(msg, type = "info") {
  statusEl.textContent = msg;
  statusEl.className = `status-msg ${type}`;
  statusEl.style.display = msg ? "" : "none";
}

function formatDateLocal(iso) {
  const [y, m, d] = iso.split("-");
  return `${d}/${m}/${y}`;
}

async function carregarExercicios() {
  if (!alunoId) { showStatus("Aluno não informado.", "error"); return; }

  const { data: treinos } = await supabase.from("treinos").select("id_treino").eq("id_aluno_fk", alunoId);
  const treinoIds = (treinos || []).map(t => t.id_treino);

  let exIds = [];
  if (treinoIds.length) {
    const { data: used } = await supabase.from("treino_exercicio").select("id_exercicio_fk").in("id_treino_fk", treinoIds);
    exIds = [...new Set((used || []).map(u => u.id_exercicio_fk))].filter(Boolean);
  }

  let exs = [];
  if (exIds.length) {
    const { data } = await supabase.from("exercicios").select("id_exercicio, nome_exercicio")
      .in("id_exercicio", exIds).order("nome_exercicio", { ascending: true });
    exs = data || [];
  } else {
    const { data } = await supabase.from("exercicios").select("id_exercicio, nome_exercicio")
      .order("nome_exercicio", { ascending: true });
    exs = data || [];
  }

  selectEx.innerHTML = `<option value="">— selecione um exercício —</option>` +
    exs.map(e => `<option value="${e.id_exercicio}">${e.nome_exercicio}</option>`).join("");

  if (!exs.length) showStatus("Nenhum exercício disponível.", "info");
}

selectEx.onchange = async () => {
  const exId = selectEx.value;
  chartArea.style.display = "none";
  showStatus("", "");
  if (!exId) return;

  showStatus("Carregando dados...", "info");

  const { data: treinos } = await supabase.from("treinos")
    .select("id_treino, data_treino").eq("id_aluno_fk", alunoId)
    .order("data_treino", { ascending: true });

  if (!treinos?.length) { showStatus("Sem treinos registrados.", "info"); return; }

  const treinoIds = treinos.map(t => t.id_treino);
  const { data: series } = await supabase.from("treino_exercicio")
    .select("id_treino_fk, carga, repeticoes")
    .in("id_treino_fk", treinoIds).eq("id_exercicio_fk", Number(exId));

  const mapByTreino = {};
  (series || []).forEach(s => {
    if (!mapByTreino[s.id_treino_fk]) mapByTreino[s.id_treino_fk] = [];
    mapByTreino[s.id_treino_fk].push(s);
  });

  const labels = [], cargasMax = [], repsAvg = [];
  treinos.forEach(t => {
    const arr = mapByTreino[t.id_treino];
    if (!arr) return;
    labels.push(formatDateLocal(t.data_treino));
    const cargas = arr.map(a => Number(a.carga      || 0));
    const reps   = arr.map(a => Number(a.repeticoes || 0));
    cargasMax.push(Math.max(...cargas));
    repsAvg.push(+(reps.reduce((s, x) => s + x, 0) / reps.length).toFixed(1));
  });

  if (!labels.length) { showStatus("Exercício ainda não foi realizado.", "info"); return; }

  showStatus("", "");
  if (chart) chart.destroy();
  chartArea.style.display = "";

  chart = new Chart(ctx, {
    type: "line",
    data: {
      labels,
      datasets: [
        { label: "Carga máxima (kg)", data: cargasMax, borderColor: "#6c2bd9", backgroundColor: "rgba(108,43,217,.08)", tension: .3, spanGaps: true, pointRadius: 4 },
        { label: "Reps médias",       data: repsAvg,   borderColor: "#0e9f6e", backgroundColor: "rgba(14,159,110,.08)",  tension: .3, spanGaps: true, yAxisID: "y2", pointRadius: 4 },
      ],
    },
    options: {
      responsive: true,
      interaction: { mode: "index", intersect: false },
      plugins: { legend: { position: "top", labels: { font: { size: 12 } } } },
      scales: {
        y:  { title: { display: true, text: "Carga (kg)" }, beginAtZero: true },
        y2: { position: "right", title: { display: true, text: "Reps" }, beginAtZero: true, grid: { display: false } },
      },
    },
  });
};

carregarExercicios();
