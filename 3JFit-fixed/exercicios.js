import { supabase } from "./supabase.js";
import { ic } from "./icons.js";

const listaEl    = document.getElementById("listaExercicios");
const statusEl   = document.getElementById("statusEx");
const pesquisaEl = document.getElementById("pesquisaExercicio");
const modal      = document.getElementById("modalExercicio");
const form       = document.getElementById("formExercicio");
const fechar     = document.getElementById("fecharModal");
const cancelar   = document.getElementById("cancelarEx");
const btnNovo    = document.getElementById("btnNovoExercicio");
const titulo     = document.getElementById("tituloModal");

function abrirModal()  { modal.classList.add("open"); }
function fecharModal() {
  modal.classList.remove("open");
  form.reset();
  document.getElementById("id_exercicio").value = "";
  titulo.textContent = "Novo Exercício";
}

btnNovo.onclick  = abrirModal;
fechar.onclick   = fecharModal;
cancelar.onclick = fecharModal;
modal.addEventListener("click", e => { if (e.target === modal) fecharModal(); });

let debounceTimer;
pesquisaEl.addEventListener("input", () => {
  clearTimeout(debounceTimer);
  debounceTimer = setTimeout(() => carregarExercicios(pesquisaEl.value.trim()), 280);
});

async function carregarExercicios(filtro = "") {
  statusEl.style.display = "none";
  listaEl.innerHTML = `<p style="color:var(--text-muted);grid-column:1/-1;font-size:.88rem">Carregando...</p>`;

  let q = supabase.from("exercicios").select("*").order("nome_exercicio", { ascending: true });
  if (filtro) q = q.ilike("nome_exercicio", `%${filtro}%`);

  const { data, error } = await q;
  if (error) {
    listaEl.innerHTML = "";
    statusEl.textContent = "Erro ao carregar exercícios.";
    statusEl.className = "status-msg error";
    statusEl.style.display = "";
    return;
  }

  listaEl.innerHTML = "";
  if (!data.length) {
    statusEl.textContent = filtro ? "Nenhum exercício encontrado." : "Nenhum exercício cadastrado.";
    statusEl.className = "status-msg info";
    statusEl.style.display = "";
    return;
  }

  data.forEach(ex => {
    const card = document.createElement("div");
    card.className = "card";
    card.innerHTML = `
      <div style="font-weight:700;font-size:.92rem;margin-bottom:4px">${ex.nome_exercicio}</div>
      ${ex.grupo_muscular ? `<span class="badge" style="margin-bottom:6px;display:inline-block">${ex.grupo_muscular}</span>` : ""}
      ${ex.descricao ? `<p style="font-size:.8rem;color:var(--text-muted);margin-top:4px;margin-bottom:4px">${ex.descricao}</p>` : ""}
      <div style="display:flex;gap:8px;margin-top:10px">
        <button class="btn btn-ghost btn-sm btn-editar" style="flex:1" data-id="${ex.id_exercicio}">
          ${ic.edit} Editar
        </button>
        <button class="btn btn-danger btn-sm btn-excluir" style="flex:1" data-id="${ex.id_exercicio}">
          ${ic.trash} Excluir
        </button>
      </div>
    `;
    card.querySelector(".btn-editar").onclick  = () => editarExercicio(ex.id_exercicio);
    card.querySelector(".btn-excluir").onclick = () => excluirExercicio(ex.id_exercicio);
    listaEl.appendChild(card);
  });
}

async function editarExercicio(id) {
  const { data, error } = await supabase.from("exercicios").select("*").eq("id_exercicio", id).single();
  if (error) { alert("Erro ao buscar exercício."); return; }
  document.getElementById("id_exercicio").value  = data.id_exercicio;
  document.getElementById("nome_exercicio").value = data.nome_exercicio;
  document.getElementById("grupo_muscular").value = data.grupo_muscular ?? "";
  document.getElementById("descricao").value      = data.descricao ?? "";
  titulo.textContent = "Editar Exercício";
  abrirModal();
}

async function excluirExercicio(id) {
  if (!confirm("Excluir este exercício?")) return;
  const { error } = await supabase.from("exercicios").delete().eq("id_exercicio", id);
  if (error) { alert("Erro ao excluir."); return; }
  carregarExercicios(pesquisaEl.value.trim());
}

form.onsubmit = async e => {
  e.preventDefault();
  const id  = document.getElementById("id_exercicio").value;
  const obj = {
    nome_exercicio: document.getElementById("nome_exercicio").value.trim(),
    grupo_muscular: document.getElementById("grupo_muscular").value.trim() || null,
    descricao:      document.getElementById("descricao").value.trim() || null,
  };

  const btn = form.querySelector('[type="submit"]');
  btn.disabled = true;
  btn.innerHTML = `${ic.save} Salvando...`;

  const { error } = id
    ? await supabase.from("exercicios").update(obj).eq("id_exercicio", id)
    : await supabase.from("exercicios").insert([obj]);

  btn.disabled = false;
  btn.innerHTML = `${ic.save} Salvar`;

  if (error) { alert("Erro ao salvar exercício."); return; }
  fecharModal();
  carregarExercicios(pesquisaEl.value.trim());
};

carregarExercicios();
