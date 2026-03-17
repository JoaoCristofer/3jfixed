import { supabase } from "./supabase.js";
import { ic } from "./icons.js";

const params = new URLSearchParams(location.search);
const id     = params.get("id");

const infoEl = document.getElementById("infoAluno");
const modal  = document.getElementById("modalEditarAluno");
const form   = document.getElementById("formEditarAluno");

function abrirModal()  { modal.classList.add("open"); }
function fecharModal() { modal.classList.remove("open"); }

document.getElementById("fecharModalEditar").onclick = fecharModal;
document.getElementById("cancelarEditar").onclick    = fecharModal;
modal.addEventListener("click", e => { if (e.target === modal) fecharModal(); });

let alunoData = null;

async function carregarDetalhes() {
  if (!id) { infoEl.innerHTML = "<p>Aluno não especificado.</p>"; return; }

  const { data, error } = await supabase.from("alunos").select("*").eq("id_aluno", id).single();
  if (error) { infoEl.innerHTML = "<p>Erro ao carregar aluno.</p>"; return; }
  alunoData = data;

  infoEl.innerHTML = `
    <div style="font-size:1.2rem;font-weight:800;margin-bottom:10px;color:var(--text)">${data.nome}</div>
    <div class="info-row"><span class="info-label">Idade</span><span class="info-value">${data.idade ?? "—"}</span></div>
    <div class="info-row"><span class="info-label">Sexo</span><span class="info-value">${data.sexo ?? "—"}</span></div>
    <div class="info-row"><span class="info-label">Informações</span><span class="info-value" style="white-space:pre-wrap">${data.informacoes_pertinentes ?? "—"}</span></div>
  `;
}

document.getElementById("btnEditar").onclick = () => {
  if (!alunoData) return;
  document.getElementById("editNome").value  = alunoData.nome;
  document.getElementById("editIdade").value = alunoData.idade ?? "";
  document.getElementById("editSexo").value  = alunoData.sexo ?? "";
  document.getElementById("editInfo").value  = alunoData.informacoes_pertinentes ?? "";
  abrirModal();
};

form.onsubmit = async e => {
  e.preventDefault();
  const btn = form.querySelector('[type="submit"]');
  btn.disabled = true;
  btn.innerHTML = `${ic.save} Salvando...`;

  const updates = {
    nome:                    document.getElementById("editNome").value.trim(),
    idade:                   document.getElementById("editIdade").value ? parseInt(document.getElementById("editIdade").value) : null,
    sexo:                    document.getElementById("editSexo").value || null,
    informacoes_pertinentes: document.getElementById("editInfo").value.trim() || null,
  };

  const { error } = await supabase.from("alunos").update(updates).eq("id_aluno", id);
  btn.disabled = false;
  btn.innerHTML = `${ic.save} Salvar alterações`;

  if (error) { alert("Erro ao atualizar aluno."); return; }
  fecharModal();
  carregarDetalhes();
};

document.getElementById("btnExcluir").onclick = async () => {
  if (!confirm("Excluir este aluno e todos os seus treinos?")) return;
  await supabase.from("alunos").delete().eq("id_aluno", id);
  location.href = "alunos.html";
};

document.getElementById("btnNovoTreino").onclick = () => location.href = `novo_treino.html?id=${id}`;
document.getElementById("btnTreinos").onclick    = () => location.href = `treinos_anteriores.html?id=${id}`;
document.getElementById("btnDesempenho").onclick = () => location.href = `desempenho.html?id=${id}`;

carregarDetalhes();
