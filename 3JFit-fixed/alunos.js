import { supabase } from "./supabase.js";
import { ic } from "./icons.js";

const listaEl    = document.getElementById("listaAlunos");
const statusEl   = document.getElementById("statusAlunos");
const pesquisaEl = document.getElementById("pesquisaAluno");
const modal      = document.getElementById("modalAluno");
const form       = document.getElementById("formAluno");
const btnNovo    = document.getElementById("btnNovoAluno");
const fechar     = document.getElementById("fecharModalAluno");
const cancelar   = document.getElementById("cancelarAluno");
const titulo     = document.getElementById("tituloModalAluno");

function abrirModal()  { modal.classList.add("open"); }
function fecharModal() {
  modal.classList.remove("open");
  form.reset();
  document.getElementById("alunoId").value = "";
  titulo.textContent = "Novo Aluno";
}

btnNovo.onclick  = abrirModal;
fechar.onclick   = fecharModal;
cancelar.onclick = fecharModal;
modal.addEventListener("click", e => { if (e.target === modal) fecharModal(); });

let debounceTimer;
pesquisaEl.addEventListener("input", () => {
  clearTimeout(debounceTimer);
  debounceTimer = setTimeout(() => carregarAlunos(pesquisaEl.value.trim()), 280);
});

async function carregarAlunos(filtro = "") {
  statusEl.style.display = "none";
  listaEl.innerHTML = `<p style="color:var(--text-muted);grid-column:1/-1;font-size:.88rem">Carregando...</p>`;

  let q = supabase.from("alunos").select("*").order("nome", { ascending: true });
  if (filtro) q = q.ilike("nome", `%${filtro}%`);

  const { data, error } = await q;
  if (error) {
    listaEl.innerHTML = "";
    statusEl.textContent = "Erro ao carregar alunos.";
    statusEl.className = "status-msg error";
    statusEl.style.display = "";
    return;
  }

  listaEl.innerHTML = "";
  if (!data.length) {
    statusEl.textContent = filtro ? "Nenhum aluno encontrado." : "Nenhum aluno cadastrado ainda.";
    statusEl.className = "status-msg info";
    statusEl.style.display = "";
    return;
  }

  data.forEach(aluno => {
    const card = document.createElement("div");
    card.className = "card";
    const sub = [aluno.idade ? aluno.idade + " anos" : "", aluno.sexo || ""].filter(Boolean).join(" · ");
    card.innerHTML = `
      <div style="display:flex;align-items:flex-start;justify-content:space-between;gap:8px;margin-bottom:10px">
        <div style="min-width:0">
          <div style="font-weight:700;font-size:.95rem;overflow:hidden;text-overflow:ellipsis;white-space:nowrap">${aluno.nome}</div>
          ${sub ? `<div style="font-size:.8rem;color:var(--text-muted);margin-top:2px">${sub}</div>` : ""}
        </div>
        <button class="btn btn-muted btn-sm btn-editar" data-id="${aluno.id_aluno}" title="Editar aluno" style="flex-shrink:0;padding:7px">
          ${ic.edit}
        </button>
      </div>
      <button class="btn btn-primary btn-full btn-detalhe" data-id="${aluno.id_aluno}" style="font-size:.85rem">
        Ver detalhes
        <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round"><polyline points="9 18 15 12 9 6"/></svg>
      </button>
    `;
    card.querySelector(".btn-detalhe").onclick = () => location.assign(`aluno_detalhe.html?id=${aluno.id_aluno}`);
    card.querySelector(".btn-editar").onclick  = () => editarAluno(aluno);
    listaEl.appendChild(card);
  });
}

function editarAluno(aluno) {
  document.getElementById("alunoId").value    = aluno.id_aluno;
  document.getElementById("alunoNome").value  = aluno.nome;
  document.getElementById("alunoIdade").value = aluno.idade ?? "";
  document.getElementById("alunoSexo").value  = aluno.sexo ?? "";
  document.getElementById("alunoInfo").value  = aluno.informacoes_pertinentes ?? "";
  titulo.textContent = "Editar Aluno";
  abrirModal();
}

form.onsubmit = async e => {
  e.preventDefault();
  const id    = document.getElementById("alunoId").value;
  const dados = {
    nome:                    document.getElementById("alunoNome").value.trim(),
    idade:                   document.getElementById("alunoIdade").value ? parseInt(document.getElementById("alunoIdade").value) : null,
    sexo:                    document.getElementById("alunoSexo").value || null,
    informacoes_pertinentes: document.getElementById("alunoInfo").value.trim() || null,
  };

  const btn = form.querySelector('[type="submit"]');
  btn.disabled = true;
  btn.innerHTML = `${ic.save} Salvando...`;

  const { error } = id
    ? await supabase.from("alunos").update(dados).eq("id_aluno", id)
    : await supabase.from("alunos").insert([dados]);

  btn.disabled = false;
  btn.innerHTML = `${ic.save} Salvar`;

  if (error) { alert("Erro ao salvar aluno."); return; }
  fecharModal();
  carregarAlunos(pesquisaEl.value.trim());
};

carregarAlunos();
