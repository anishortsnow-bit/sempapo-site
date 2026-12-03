/* Comparador de celular por faixa e uso (sempapo.com.br/celulares/ e o protótipo B).
   Dados: <script type="application/json" id="dados-comparador">, gerado de dados/comparador.json pelo build.py
   (no protótipo, pelo prototipos/_montar.py). Preço da Amazon entra à mão, com data e hora; nada aqui se atualiza sozinho.
   A ordem de cada uso sai da régua do uso; empate: o mais barato no Pix fica na frente.
   Celular sem a medida da régua fica fora do ranking (e aparece como tal); com menos de 2 medidos: sem prova, sem ranking. */
(function () {
  "use strict";
  var D = JSON.parse(document.getElementById("dados-comparador").textContent);
  var CEL = D.celulares;
  var res = document.getElementById("resultado");

  function brl(v) { return "R$ " + v.toLocaleString("pt-BR", { minimumFractionDigits: 2, maximumFractionDigits: 2 }); }
  function mil(v) { return v.toLocaleString("pt-BR"); }
  function esc(t) { return String(t).replace(/[&<>"]/g, function (c) { return { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c]; }); }
  function horas(min) { return Math.floor(min / 60) + "h" + String(min % 60).padStart(2, "0"); }
  function fonte(f) {
    if (!f) return "";
    return f[1] ? '<a href="' + esc(f[1]) + '" rel="noopener" target="_blank">' + esc(f[0]) + " ↗</a>" : '<span class="fonte">Fonte: ' + esc(f[0]) + "</span>";
  }

  /* Cada uso: a medida (null = sem prova), como mostrar, e a linha de prova de cada celular. */
  var USOS = {
    jogos: {
      titulo: "Pra jogos",
      criterio: "Ordem pelo AnTuTu 11 (média do nanoreview), com o teste de jogo de cada um quando existe.",
      medida: function (c) { return c.antutu && !c.antutu.estimativa ? c.antutu.total : null; },
      valor: function (c) { return (c.antutu.total / 1e6).toFixed(2).replace(".", ",") + " mi"; }, rot: "AnTuTu 11",
      prova: function (c) {
        var l = [[c.nome + ": AnTuTu 11 " + mil(c.antutu.total) + " (GPU " + mil(c.antutu.gpu) + ").", c.antutu.fonte]];
        (c.jogo || []).forEach(function (j) { l.push([c.nome + ": " + j[0], j[1]]); });
        return l;
      },
      fora: function (c) { return c.antutu && c.antutu.estimativa ? "o nanoreview não tem medição de usuário, só estimativa" : "sem AnTuTu 11 com fonte"; }
    },
    tela: {
      titulo: "Pela tela",
      criterio: "Ordem pela taxa de atualização: quanto mais hertz, mais lisa a imagem na rolagem e no jogo.",
      medida: function (c) { return c.hz ? c.hz.valor : null; },
      valor: function (c) { return c.hz.valor + " Hz"; }, rot: "atualização",
      prova: function (c) { return [[c.nome + ": " + c.hz.valor + " Hz" + (c.hz.obs ? " (" + c.hz.obs + ")" : "") + ".", c.hz.fonte]]; },
      fora: function () { return "sem ficha com fonte"; }
    },
    fotos: {
      titulo: "Pra fotos e vídeo",
      criterio: "Ordem pela nota de câmera do DXOMARK, o laboratório que testa todos do mesmo jeito.",
      medida: function (c) { return c.camera && c.camera.nota && !c.camera.antigo ? c.camera.nota : null; },
      valor: function (c) { return String(c.camera.nota); }, rot: "DXOMARK",
      prova: function (c) { return [[c.nome + ": nota " + c.camera.nota + " de câmera no DXOMARK.", c.camera.fonte]]; },
      fora: function (c) {
        if (c.camera && c.camera.antigo) return "nota " + c.camera.nota + " num protocolo antigo do DXOMARK, que o próprio site diz não comparar com o atual";
        return "o DXOMARK não testou a câmera";
      }
    },
    custo: {
      titulo: "Custo-benefício",
      criterio: "Nossa conta: pontos de AnTuTu 11 por real pago no Pix. Mais pontos por real, mais desempenho pelo dinheiro.",
      medida: function (c) { return c.antutu && !c.antutu.estimativa ? c.antutu.total / c.pix : null; },
      valor: function (c) { return Math.round(c.antutu.total / c.pix) + " pts/R$"; }, rot: "por real",
      prova: function (c) {
        return [[c.nome + ": " + mil(c.antutu.total) + " ÷ " + brl(c.pix) + " = " + Math.round(c.antutu.total / c.pix) + " pontos por real.",
                 [c.antutu.fonte[0] + " + Amazon " + c.quando, c.antutu.fonte[1]]]];
      },
      fora: function (c) { return USOS.jogos.fora(c); }
    },
    bateria: {
      titulo: "Pela bateria",
      /* Régua por faixa (dados: faixa.bateria): o teste que mediu mais celulares da faixa; empate fica com o GSMArena. */
      criterio: function (f) {
        var ids = f.celulares, g = ids.filter(function (i) { return CEL[i].bateria && CEL[i].bateria.gsm; }).length,
            o = ids.filter(function (i) { return CEL[i].bateria && CEL[i].bateria.odn; }).length;
        var porque = g === o ? " Os dois testes que a gente usa mediram o mesmo número de celulares desta faixa; nesse caso fica o do GSMArena."
                             : " Nesta faixa, é o teste que mediu mais celulares.";
        return (f.bateria === "odn"
          ? "Ordem pelo teste de bateria da Oficina da Net: o mesmo roteiro de 7h45 de uso em todos; na frente, quem gasta menos carga."
          : "Ordem pelo teste de uso ativo do GSMArena (navegação, vídeo e jogo), o mesmo para todos.") + porque;
      },
      medida: function (c) {
        var b = c.bateria || {};
        if (regua === "odn") return b.odn ? (b.odn.durou === "7h45" ? 100 - b.odn.gastou : 0) : null;
        return b.gsm ? b.gsm.minutos : null;
      },
      valor: function (c) {
        if (regua === "gsm") return horas(c.bateria.gsm.minutos);
        return c.bateria.odn.durou === "7h45" ? "sobrou " + (100 - c.bateria.odn.gastou) + "%" : "desligou em " + c.bateria.odn.durou;
      },
      rot: function () { return regua === "odn" ? "teste de 7h45" : "uso ativo"; },
      prova: function (c) {
        var b = c.bateria, l = [];
        function linhaGsm() { return [c.nome + ": " + horas(b.gsm.minutos) + " no teste de uso ativo do GSMArena, com " + mil(c.mah) + " mAh.", b.gsm.fonte]; }
        function linhaOdn() {
          var t = b.odn.durou === "7h45"
            ? "no teste de 7h45 da Oficina da Net, gastou " + b.odn.gastou + "% da bateria e terminou com " + (100 - b.odn.gastou) + "%"
            : "no teste de 7h45 da Oficina da Net, a bateria acabou e o celular desligou em " + b.odn.durou + ", antes do fim";
          return [c.nome + ": " + t + (b.odn.obs ? " (" + b.odn.obs + ")" : "") + ", com " + mil(c.mah) + " mAh.", b.odn.fonte];
        }
        if (regua === "odn") { l.push(linhaOdn()); if (b.gsm) l.push(linhaGsm()); }
        else { l.push(linhaGsm()); if (b.odn) l.push(linhaOdn()); }
        return l;
      },
      fora: function (c) {
        return (regua === "odn" ? "a Oficina da Net não testou" : "o GSMArena não mediu") + " (bateria de fábrica: " + mil(c.mah) + " mAh)";
      }
    }
  };
  function val(x, f) { return typeof x === "function" ? x(f) : x; }
  var regua = "gsm";

  var est = { faixa: D.inicio.faixa, uso: D.inicio.uso };
  var lugar = ["nº 1", "nº 2", "nº 3", "nº 4"];

  function faixaAtual() { return D.faixas.filter(function (f) { return f.id === est.faixa; })[0]; }

  function vazio(titulo, texto, botao) {
    return '<div class="vazio"><h3>' + titulo + "</h3><p>" + texto + "</p>" +
      (botao ? '<button class="btn" type="button" data-ir="' + botao[0] + '">' + botao[1] + "</button>" : "") + "</div>";
  }

  function desenhar() {
    var f = faixaAtual(), u = USOS[est.uso];
    regua = f.bateria || "gsm";
    var todos = f.celulares.map(function (id) { var c = CEL[id]; c.id = id; return c; });
    var medidos = todos.filter(function (c) { return u.medida(c) !== null; });
    var fora = todos.filter(function (c) { return u.medida(c) === null; });
    medidos.sort(function (a, b) { return (u.medida(b) - u.medida(a)) || (a.pix - b.pix); });

    var foraHtml = fora.length ? '<p class="fora"><b>Fora do ranking:</b> ' + fora.map(function (c) { return esc(c.nome) + " (" + u.fora(c) + ")"; }).join("; ") + ".</p>" : "";
    if (medidos.length < 2) {
      res.innerHTML = vazio(u.titulo + " " + f.titulo + ": sem prova, sem ranking",
        "Nesta faixa, " + (medidos.length ? "só " + esc(medidos[0].nome) + " tem" : "nenhum dos " + todos.length + " tem") +
        " a medida que a gente usa pra esse uso. Sem prova, a gente não ordena.", null) + foraHtml + lista(todos);
      return;
    }
    var topo = u.medida(medidos[0]);
    var v = medidos[0];
    var provas = [];
    medidos.forEach(function (c) { provas = provas.concat(u.prova(c)); });
    res.innerHTML =
      '<div class="res-topo"><h2>' + u.titulo + " " + f.titulo + "</h2></div>" +
      '<p class="criterio">' + val(u.criterio, f) + (medidos.some(function (c, i) { return i && u.medida(c) === u.medida(medidos[i - 1]); }) ? " Empate: o mais barato no Pix fica na frente." : "") + "</p>" +
      '<div class="lado n' + medidos.length + '">' + medidos.map(function (c, i) {
        return '<article class="col' + (i === 0 ? " venc" : "") + '"><span class="lugar">' + lugar[i] + "</span>" +
          '<img src="' + esc(c.foto) + '" alt="" loading="lazy">' +
          '<div class="nome">' + esc(c.nome) + "</div>" +
          '<div class="valor num">' + u.valor(c) + "<small>" + val(u.rot, f) + "</small></div>" +
          '<div class="barra"><i style="--w:' + Math.round(100 * u.medida(c) / topo) + '%"></i></div>' +
          '<div class="pix"><b class="num">' + brl(c.pix) + "</b><span>Pix, Amazon" + (c.vendedor !== "Amazon.com.br" ? "<br>vendido por " + esc(c.vendedor) : "") + "<br>" + esc(c.quando) + "</span></div>" +
          '<a class="col-btn" href="' + esc(c.link) + '" rel="sponsored nofollow noopener" target="_blank">Ver na Amazon</a>' +
          "</article>";
      }).join("") + "</div>" + foraHtml +
      '<div class="baixo">' +
      '<div class="prova"><h3>A prova</h3><ul>' + provas.map(function (p) { return "<li>" + esc(p[0]) + "<br>" + fonte(p[1]) + "</li>"; }).join("") + "</ul></div>" +
      '<div class="compra"><p>Nº 1 ' + u.titulo.toLowerCase() + " " + f.titulo + ": <b>" + esc(v.nome) + "</b>, " + brl(v.pix) + " no Pix na Amazon, vendido por " + esc(v.vendedor) + " (" + esc(v.quando) + ").</p>" +
      (v.armadilha ? '<p class="armad"><b>Pegadinha da mesma página.</b> ' + esc(v.armadilha) + "</p>" : "") +
      '<a class="btn" href="' + esc(v.link) + '" rel="sponsored nofollow noopener" target="_blank">Ver na Amazon</a></div>' +
      "</div>";
  }

  /* Sem ranking: os celulares da faixa continuam com preço e botão, sem ordem. */
  function lista(todos) {
    return '<div class="lado sem-ordem n' + todos.length + '">' + todos.map(function (c) {
      return '<article class="col"><img src="' + esc(c.foto) + '" alt="" loading="lazy"><div class="nome">' + esc(c.nome) + "</div>" +
        '<div class="pix"><b class="num">' + brl(c.pix) + "</b><span>Pix, Amazon" + (c.vendedor !== "Amazon.com.br" ? "<br>vendido por " + esc(c.vendedor) : "") + "<br>" + esc(c.quando) + "</span></div>" +
        '<a class="col-btn" href="' + esc(c.link) + '" rel="sponsored nofollow noopener" target="_blank">Ver na Amazon</a></article>';
    }).join("") + "</div>";
  }

  function marcar(grupo, attr, valor) {
    document.querySelectorAll("#" + grupo + " button").forEach(function (b) { b.setAttribute("aria-pressed", b.dataset[attr] === valor ? "true" : "false"); });
  }
  document.getElementById("faixas").addEventListener("click", function (e) { var b = e.target.closest("button"); if (!b) return; est.faixa = b.dataset.faixa; marcar("faixas", "faixa", est.faixa); desenhar(); });
  document.getElementById("usos").addEventListener("click", function (e) { var b = e.target.closest("button"); if (!b) return; est.uso = b.dataset.uso; marcar("usos", "uso", est.uso); desenhar(); });
  res.addEventListener("click", function (e) { var b = e.target.closest("[data-ir]"); if (!b) return; est.faixa = b.dataset.ir; marcar("faixas", "faixa", est.faixa); desenhar(); });
  marcar("faixas", "faixa", est.faixa); marcar("usos", "uso", est.uso);
  desenhar();
})();
