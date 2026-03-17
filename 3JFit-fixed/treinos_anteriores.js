import { supabase } from "./supabase.js";
import { ic } from "./icons.js";

document.addEventListener("DOMContentLoaded", () => {
  const params  = new URLSearchParams(location.search);
  const alunoId = (() => { const v = params.get("id"); return v && !isNaN(v) ? Number(v) : null; })();

  if (!alunoId) { alert("Aluno inválido."); return; }

  const listaEl  = document.getElementById("listaTreinos");
  const statusEl = document.getElementById("status");
  const modal    = document.getElementById("modalEditar");
  const form     = document.getElementById("formEditar");
  const editCont = document.getElementById("edit_exercicios_container");

  document.getElementById("voltar").onclick    = e => { e.preventDefault(); history.back(); };
  document.getElementById("fecharModal").onclick  = fecharModal;
  document.getElementById("cancelarEditar").onclick = fecharModal;
  modal.addEventListener("click", e => { if (e.target === modal) fecharModal(); });

  let catalogExercicios = [];
  let draggedEx = null;

  function formatDateLocal(iso) {
    const [y, m, d] = iso.split("-");
    return `${d}/${m}/${y}`;
  }

  function abrirModal()  { modal.classList.add("open"); }
  function fecharModal() { modal.classList.remove("open"); }

  async function loadCatalog() {
    const { data } = await supabase.from("exercicios").select("id_exercicio, nome_exercicio").order("nome_exercicio", { ascending: true });
    catalogExercicios = data || [];
  }

  /* ── drag ── */
  function enableDrag(bloco) {
    const handle = bloco.querySelector(".drag-handle");
    if (!handle) return;
    handle.addEventListener("mousedown",  () => { bloco.draggable = true; });
    handle.addEventListener("touchstart", () => { bloco.draggable = true; }, { passive: true });
    bloco.addEventListener("dragstart", e => {
      draggedEx = bloco; bloco.classList.add("dragging"); e.dataTransfer.effectAllowed = "move";
    });
    bloco.addEventListener("dragend", () => {
      draggedEx = null; bloco.classList.remove("dragging"); bloco.draggable = false;
    });
  }

  editCont.addEventListener("dragover", e => {
    e.preventDefault();
    if (!draggedEx) return;
    const addArea = editCont.querySelector(".add-ex-area");
    const after   = getDragAfter(editCont, e.clientY);
    if (!after || after === addArea) editCont.insertBefore(draggedEx, addArea ?? null);
    else editCont.insertBefore(draggedEx, after);
  });

  function getDragAfter(container, y) {
    return [...container.querySelectorAll(".ex-edit:not(.dragging)")]
      .reduce((closest, el) => {
        const offset = y - el.getBoundingClientRect().top - el.getBoundingClientRect().height / 2;
        return (offset < 0 && offset > closest.offset) ? { offset, element: el } : closest;
      }, { offset: Number.NEGATIVE_INFINITY }).element;
  }

  /* ── criar bloco exercício no modal ── */
  function criarBlocoExercicio(idEx, nomeEx, seriesData = []) {
    const bloco = document.createElement("div");
    bloco.className = "ex-edit";
    bloco.dataset.idEx = idEx;

    bloco.innerHTML = `
      <div class="ex-edit-header">
        <div class="ex-edit-left">
          <span class="drag-handle" title="Arrastar para reordenar">${ic.gripVertical}</span>
          <strong>${nomeEx}</strong>
        </div>
        <button type="button" class="btn btn-danger btn-sm remove-ex-btn">${ic.trash} Remover</button>
      </div>
      <div class="series-edit-list"></div>
      <button type="button" class="btn btn-success btn-sm add-serie-btn" style="margin-top:8px">${ic.plus} Série</button>
    `;

    bloco.querySelector(".remove-ex-btn").onclick = () => {
      if (confirm("Remover este exercício do treino?")) bloco.remove();
    };

    const list = bloco.querySelector(".series-edit-list");

    function addSerieRow(carga = "", reps = "", obs = "") {
      const row = document.createElement("div");
      row.className = "series-row";
      row.innerHTML = `
        <div><label>Peso (kg)</label><input class="edit-carga" type="number" value="${carga}" placeholder="0" min="0" step="0.5" inputmode="decimal"></div>
        <div><label>Repetições</label><input class="edit-reps" type="number" value="${reps}" placeholder="0" min="0" inputmode="numeric"></div>
        <div class="obs-col"><label>Observações</label><textarea class="edit-obs" rows="1">${obs}</textarea></div>
        <div class="remove-col">
          <button type="button" class="btn btn-muted btn-sm remove-btn">${ic.minus} Remover série</button>
        </div>
      `;
      row.querySelector(".remove-btn").onclick = () => row.remove();
      list.appendChild(row);
    }

    seriesData.length ? seriesData.forEach(s => addSerieRow(s.carga ?? "", s.repeticoes ?? "", s.observacoes ?? "")) : addSerieRow();

    bloco.querySelector(".add-serie-btn").onclick = () => addSerieRow();
    enableDrag(bloco);
    return bloco;
  }

  /* ── carregar treinos ── */
  async function carregarTreinos() {
    statusEl.style.display = "none";
    listaEl.innerHTML = `<p style="color:var(--text-muted);font-size:.88rem">Carregando...</p>`;

    const { data: treinos, error } = await supabase
      .from("treinos")
      .select("id_treino, id_aluno_fk, data_treino, observacoes_gerais, created_at")
      .eq("id_aluno_fk", alunoId)
      .order("data_treino", { ascending: false })
      .order("created_at",  { ascending: false });

    if (error) {
      listaEl.innerHTML = "";
      statusEl.textContent = "Erro ao carregar treinos.";
      statusEl.className = "status-msg error"; statusEl.style.display = ""; return;
    }
    if (!treinos.length) {
      listaEl.innerHTML = "";
      statusEl.textContent = "Nenhum treino registrado ainda.";
      statusEl.className = "status-msg info"; statusEl.style.display = ""; return;
    }

    const treinoIds = treinos.map(t => t.id_treino);

    const { data: seriesAll } = await supabase.from("treino_exercicio").select("*")
      .in("id_treino_fk", treinoIds).order("ordem_exercicio").order("series");

    const exercIds = [...new Set((seriesAll || []).map(s => s.id_exercicio_fk))];
    let exercMap = {};
    if (exercIds.length) {
      const { data: exs } = await supabase.from("exercicios").select("id_exercicio, nome_exercicio").in("id_exercicio", exercIds);
      (exs || []).forEach(e => (exercMap[e.id_exercicio] = e.nome_exercicio));
    }

    const seriesPorTreino = {};
    (seriesAll || []).forEach(s => {
      if (!seriesPorTreino[s.id_treino_fk]) seriesPorTreino[s.id_treino_fk] = [];
      seriesPorTreino[s.id_treino_fk].push(s);
    });

    listaEl.innerHTML = "";
    treinos.forEach(t => {
      const card = document.createElement("div");
      card.className = "card";

      const series  = seriesPorTreino[t.id_treino] || [];
      const seen    = new Map();
      const ordered = [];
      series.forEach(s => {
        if (!seen.has(s.id_exercicio_fk)) { seen.set(s.id_exercicio_fk, []); ordered.push(s.id_exercicio_fk); }
        seen.get(s.id_exercicio_fk).push(s);
      });

      let exHtml = "";
      ordered.forEach(idEx => {
        const rows = seen.get(idEx);
        exHtml += `<div class="detail-ex"><strong>${exercMap[idEx] || "Exercício"}</strong>`;
        rows.forEach((r, i) => {
          exHtml += `<div class="detail-serie">Série ${r.series ?? i+1}: ${r.repeticoes ?? "—"} reps · ${r.carga ?? "—"} kg${r.observacoes ? ` — ${r.observacoes}` : ""}</div>`;
        });
        exHtml += `</div>`;
      });

      card.innerHTML = `
        <div style="display:flex;justify-content:space-between;align-items:flex-start;gap:8px;margin-bottom:8px">
          <div>
            <div class="treino-date">${formatDateLocal(t.data_treino)}</div>
            <div class="treino-meta">Registrado em ${new Date(t.created_at).toLocaleString("pt-BR")}${t.observacoes_gerais ? ` · ${t.observacoes_gerais}` : ""}</div>
          </div>
          <span class="badge">${ordered.length} ex.</span>
        </div>
        <div>${exHtml}</div>
        <div style="display:flex;gap:8px;margin-top:12px">
          <button class="btn btn-ghost btn-sm btn-editar" data-id="${t.id_treino}" style="flex:1">${ic.edit} Editar</button>
          <button class="btn btn-danger btn-sm btn-excluir" data-id="${t.id_treino}" style="flex:1">${ic.trash} Excluir</button>
        </div>
      `;
      card.querySelector(".btn-editar").onclick  = () => abrirEditar(t.id_treino);
      card.querySelector(".btn-excluir").onclick = () => excluirTreino(t.id_treino);
      listaEl.appendChild(card);
    });
  }

  /* ── abrir editar ── */
  async function abrirEditar(idTreino) {
    if (!catalogExercicios.length) await loadCatalog();

    const { data: treino } = await supabase.from("treinos").select("*").eq("id_treino", idTreino).single();
    document.getElementById("edit_id_treino").value          = treino.id_treino;
    document.getElementById("edit_data_treino").value        = treino.data_treino;
    document.getElementById("edit_observacoes_gerais").value = treino.observacoes_gerais ?? "";

    editCont.innerHTML = "";

    const { data: series } = await supabase.from("treino_exercicio").select("*")
      .eq("id_treino_fk", idTreino).order("ordem_exercicio").order("series");

    const grouped = new Map();
    const orderedIds = [];
    (series || []).forEach(s => {
      if (!grouped.has(s.id_exercicio_fk)) { grouped.set(s.id_exercicio_fk, []); orderedIds.push(s.id_exercicio_fk); }
      grouped.get(s.id_exercicio_fk).push(s);
    });

    let exMap = {};
    if (orderedIds.length) {
      const { data: exs } = await supabase.from("exercicios").select("id_exercicio, nome_exercicio").in("id_exercicio", orderedIds);
      (exs || []).forEach(e => (exMap[e.id_exercicio] = e.nome_exercicio));
    }

    orderedIds.forEach(idEx => {
      editCont.appendChild(criarBlocoExercicio(idEx, exMap[idEx] ?? `Exercício #${idEx}`, grouped.get(idEx)));
    });

    /* área adicionar exercício */
    const addArea = document.createElement("div");
    addArea.className = "add-ex-area";
    addArea.innerHTML = `
      <div class="area-title">Adicionar exercício</div>
      <div class="search-wrap" style="margin-bottom:8px">
        <span class="search-icon">${ic.search}</span>
        <input type="search" class="add-ex-search" placeholder="Pesquisar...">
      </div>
      <select class="add-ex-select" style="margin-bottom:8px"></select>
      <button type="button" class="btn btn-primary btn-sm btn-confirmar-ex" style="width:100%">${ic.plus} Adicionar</button>
    `;

    const searchEl = addArea.querySelector(".add-ex-search");
    const selectEl = addArea.querySelector(".add-ex-select");

    function renderCatalog(f = "") {
      const low = f.toLowerCase();
      selectEl.innerHTML = catalogExercicios
        .filter(e => e.nome_exercicio.toLowerCase().includes(low))
        .map(e => `<option value="${e.id_exercicio}">${e.nome_exercicio}</option>`).join("");
    }
    renderCatalog();
    searchEl.addEventListener("input", () => renderCatalog(searchEl.value));

    addArea.querySelector(".btn-confirmar-ex").onclick = () => {
      const idEx = selectEl.value;
      const nome = catalogExercicios.find(e => e.id_exercicio == idEx)?.nome_exercicio;
      if (!idEx) return;
      editCont.insertBefore(criarBlocoExercicio(idEx, nome ?? "Exercício"), addArea);
      searchEl.value = "";
      renderCatalog();
    };

    editCont.appendChild(addArea);
    abrirModal();
  }

  /* ── salvar edição ── */
  form.onsubmit = async e => {
    e.preventDefault();
    const idTreino = document.getElementById("edit_id_treino").value;
    const data     = document.getElementById("edit_data_treino").value;
    const obs      = document.getElementById("edit_observacoes_gerais").value.trim();

    const btn = form.querySelector('[type="submit"]');
    btn.disabled = true; btn.innerHTML = `${ic.save} Salvando...`;

    await supabase.from("treinos").update({ data_treino: data, observacoes_gerais: obs || null }).eq("id_treino", idTreino);
    await supabase.from("treino_exercicio").delete().eq("id_treino_fk", idTreino);

    const inserts = [];
    editCont.querySelectorAll(".ex-edit").forEach((bloco, ordemIdx) => {
      const idEx = bloco.dataset.idEx;
      bloco.querySelectorAll(".series-row").forEach((row, idx) => {
        inserts.push({
          id_treino_fk: idTreino, id_exercicio_fk: idEx,
          ordem_exercicio: ordemIdx + 1, series: idx + 1,
          carga:      row.querySelector(".edit-carga").value || null,
          repeticoes: row.querySelector(".edit-reps").value  || null,
          observacoes:row.querySelector(".edit-obs").value.trim() || null,
          unidade:    "kg",
        });
      });
    });

    if (inserts.length) {
      const { error } = await supabase.from("treino_exercicio").insert(inserts);
      if (error) { alert("Erro ao salvar exercícios."); console.error(error); btn.disabled = false; btn.innerHTML = `${ic.save} Salvar alterações`; return; }
    }

    btn.disabled = false; btn.innerHTML = `${ic.save} Salvar alterações`;
    fecharModal();
    carregarTreinos();
  };

  /* ── excluir ── */
  async function excluirTreino(idTreino) {
    if (!confirm("Excluir este treino?")) return;
    await supabase.from("treino_exercicio").delete().eq("id_treino_fk", idTreino);
    await supabase.from("treinos").delete().eq("id_treino", idTreino);
    carregarTreinos();
  }

  loadCatalog();
  carregarTreinos();
});
