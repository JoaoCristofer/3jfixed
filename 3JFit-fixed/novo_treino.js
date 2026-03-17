import { supabase } from "./supabase.js";
import { ic } from "./icons.js";

document.addEventListener("DOMContentLoaded", () => {
  const params  = new URLSearchParams(location.search);
  const alunoId = params.get("id");

  const alunoNomeEl  = document.getElementById("alunoNomeDisplay");
  const dataTreinoEl = document.getElementById("dataTreino");
  const obsGeraisEl  = document.getElementById("observacoesGerais");
  const wrapperEl    = document.getElementById("exerciciosWrapper");
  const btnAddEx     = document.getElementById("btnAddEx");
  const btnSalvar    = document.getElementById("btnSalvar");
  const statusEl     = document.getElementById("statusMsg");

  document.getElementById("btnCancelar").onclick  = () => history.back();
  document.getElementById("btnCancelar2").onclick = () => history.back();

  if (!alunoId) { showStatus("Aluno não informado.", "error"); return; }

  /* ── data local correta ── */
  const hoje = new Date();
  dataTreinoEl.value = `${hoje.getFullYear()}-${String(hoje.getMonth()+1).padStart(2,"0")}-${String(hoje.getDate()).padStart(2,"0")}`;

  (async () => {
    const { data } = await supabase.from("alunos").select("nome").eq("id_aluno", alunoId).single();
    alunoNomeEl.textContent = data?.nome ?? `ID ${alunoId}`;
  })();

  let catalog   = [];
  let dragSrcEl = null;

  async function loadCatalog() {
    const { data } = await supabase.from("exercicios").select("id_exercicio, nome_exercicio");
    catalog = (data || []).sort((a, b) => a.nome_exercicio.localeCompare(b.nome_exercicio, "pt-BR"));
  }

  async function criarNovoExercicio(nome) {
    const { data, error } = await supabase.from("exercicios")
      .insert([{ nome_exercicio: nome }])
      .select("id_exercicio, nome_exercicio").single();
    if (error) throw error;
    catalog.push(data);
    catalog.sort((a, b) => a.nome_exercicio.localeCompare(b.nome_exercicio, "pt-BR"));
    return data;
  }

  /* ── Drag & Drop ── */
  function enableDrag(block) {
    const handle = block.querySelector(".drag-handle");
    if (!handle) return;
    handle.addEventListener("mousedown",  () => { block.draggable = true; });
    handle.addEventListener("touchstart", () => { block.draggable = true; }, { passive: true });
    block.addEventListener("dragstart", e => {
      dragSrcEl = block; block.classList.add("dragging"); e.dataTransfer.effectAllowed = "move";
    });
    block.addEventListener("dragend", () => {
      dragSrcEl = null; block.classList.remove("dragging"); block.draggable = false;
    });
  }

  wrapperEl.addEventListener("dragover", e => {
    e.preventDefault();
    if (!dragSrcEl) return;
    const after = getDragAfter(wrapperEl, e.clientY);
    after ? wrapperEl.insertBefore(dragSrcEl, after) : wrapperEl.appendChild(dragSrcEl);
  });

  function getDragAfter(container, y) {
    return [...container.querySelectorAll(".ex-block:not(.dragging)")]
      .reduce((closest, el) => {
        const offset = y - el.getBoundingClientRect().top - el.getBoundingClientRect().height / 2;
        return (offset < 0 && offset > closest.offset) ? { offset, element: el } : closest;
      }, { offset: Number.NEGATIVE_INFINITY }).element;
  }

  /* ── bloco exercício ── */
  function createExerciseBlock() {
    const block = document.createElement("div");
    block.className = "ex-block";

    const header = document.createElement("div");
    header.className = "ex-block-header";

    /* handle */
    const handle = document.createElement("span");
    handle.className = "drag-handle";
    handle.title = "Arrastar para reordenar";
    handle.innerHTML = ic.gripVertical;

    /* selects wrap */
    const selectsWrap = document.createElement("div");
    selectsWrap.className = "ex-block-selects";

    const searchEl = document.createElement("input");
    searchEl.type = "search";
    searchEl.placeholder = "Pesquisar...";

    const select = document.createElement("select");
    function renderOptions(f = "") {
      const low = f.toLowerCase();
      select.innerHTML = `<option value="">— selecione —</option>` +
        catalog.filter(e => e.nome_exercicio.toLowerCase().includes(low))
               .map(e => `<option value="${e.id_exercicio}">${e.nome_exercicio}</option>`).join("");
    }
    renderOptions();
    searchEl.addEventListener("input", () => renderOptions(searchEl.value));
    select.addEventListener("change", () => {
      const v = Number(select.value);
      v ? (block.dataset.idEx = v) : delete block.dataset.idEx;
    });

    /* btn criar */
    const btnNovo = document.createElement("button");
    btnNovo.type = "button";
    btnNovo.className = "btn btn-ghost btn-sm";
    btnNovo.style.whiteSpace = "nowrap";
    btnNovo.innerHTML = `${ic.plus} Criar`;
    btnNovo.onclick = async () => {
      const nome = prompt("Nome do novo exercício:");
      if (!nome?.trim()) return;
      try {
        const novo = await criarNovoExercicio(nome.trim());
        renderOptions();
        select.value = novo.id_exercicio;
        block.dataset.idEx = novo.id_exercicio;
      } catch { alert("Erro ao criar exercício."); }
    };

    selectsWrap.append(searchEl, select, btnNovo);

    /* btn remover exercício */
    const btnRemEx = document.createElement("button");
    btnRemEx.type = "button";
    btnRemEx.className = "btn btn-danger btn-sm";
    btnRemEx.style.padding = "7px 9px";
    btnRemEx.innerHTML = ic.trash;
    btnRemEx.title = "Remover exercício";
    btnRemEx.onclick = () => { if (confirm("Remover este exercício?")) block.remove(); };

    header.append(handle, selectsWrap, btnRemEx);
    block.appendChild(header);

    /* séries */
    const seriesList = document.createElement("div");
    seriesList.className = "series-list";

    function addSerie() {
      const row = document.createElement("div");
      row.className = "series-row";
      row.innerHTML = `
        <div><label>Peso (kg)</label><input type="number" class="s-carga" placeholder="0" min="0" step="0.5" inputmode="decimal"></div>
        <div><label>Repetições</label><input type="number" class="s-reps" placeholder="0" min="0" inputmode="numeric"></div>
        <div class="obs-col"><label>Observações</label><textarea class="s-obs" placeholder="Opcional..." rows="1"></textarea></div>
        <div class="remove-col">
          <button type="button" class="btn btn-muted btn-sm">
            ${ic.minus} Remover série
          </button>
        </div>
      `;
      row.querySelector(".btn-muted").onclick = () => row.remove();
      seriesList.appendChild(row);
    }
    addSerie();

    const btnAddSerie = document.createElement("button");
    btnAddSerie.type = "button";
    btnAddSerie.className = "btn btn-success btn-sm";
    btnAddSerie.style.marginTop = "8px";
    btnAddSerie.innerHTML = `${ic.plus} Série`;
    btnAddSerie.onclick = addSerie;

    block.append(seriesList, btnAddSerie);
    wrapperEl.appendChild(block);
    enableDrag(block);
  }

  function showStatus(msg, type = "info") {
    statusEl.textContent = msg;
    statusEl.className = `status-msg ${type}`;
    statusEl.style.display = "";
  }

  /* ── salvar ── */
  btnSalvar.onclick = async () => {
    statusEl.style.display = "none";
    const blocos = [...wrapperEl.querySelectorAll(".ex-block")];
    if (!blocos.some(b => Number(b.dataset.idEx))) {
      showStatus("Selecione pelo menos um exercício.", "error"); return;
    }
    btnSalvar.disabled = true;
    btnSalvar.innerHTML = `${ic.save} Salvando...`;

    const { data: treino, error: errT } = await supabase.from("treinos").insert([{
      id_aluno_fk: Number(alunoId),
      data_treino: dataTreinoEl.value,
      observacoes_gerais: obsGeraisEl.value.trim() || null,
    }]).select("id_treino").single();

    if (errT) {
      showStatus("Erro ao salvar treino.", "error");
      btnSalvar.disabled = false; btnSalvar.innerHTML = `${ic.save} Salvar treino`; return;
    }

    const inserts = [];
    blocos.forEach((block, ordemIdx) => {
      const idEx = Number(block.dataset.idEx);
      if (!idEx) return;
      block.querySelectorAll(".series-row").forEach((row, idx) => {
        inserts.push({
          id_treino_fk: treino.id_treino, id_exercicio_fk: idEx,
          carga:        row.querySelector(".s-carga").value ? Number(row.querySelector(".s-carga").value) : null,
          repeticoes:   row.querySelector(".s-reps").value  ? Number(row.querySelector(".s-reps").value)  : null,
          series: idx + 1, ordem_exercicio: ordemIdx + 1, unidade: "kg",
          observacoes:  row.querySelector(".s-obs").value.trim() || null,
        });
      });
    });

    if (!inserts.length) {
      showStatus("Nenhuma série válida.", "error");
      await supabase.from("treinos").delete().eq("id_treino", treino.id_treino);
      btnSalvar.disabled = false; btnSalvar.innerHTML = `${ic.save} Salvar treino`; return;
    }

    const { error: errI } = await supabase.from("treino_exercicio").insert(inserts);
    if (errI) {
      showStatus("Erro ao salvar exercícios.", "error");
      btnSalvar.disabled = false; btnSalvar.innerHTML = `${ic.save} Salvar treino`; return;
    }

    showStatus("Treino salvo com sucesso!", "success");
    setTimeout(() => location.href = `treinos_anteriores.html?id=${alunoId}`, 700);
  };

  btnAddEx.onclick = createExerciseBlock;
  loadCatalog();
});
