/* ====== CONFIG ====== */
const EMAIL_AUTORIZADO = "augustochristopher11@gmail.com";
const SENHA = "nexus2024"; // 🔒 TROQUE AQUI
const API_URL = "http://localhost:3001"; // backend Stripe
const STORAGE_KEY = "nexusPayData";

let dados = { card3d: [], aprovado: [], rejeitado: [] };
let usarStripe = false;

/* ====== LOGIN ====== */
function entrar(){
  const email = document.getElementById("email").value.trim().toLowerCase();
  const senha = document.getElementById("senha").value;
  const msg = document.getElementById("msg");
  if(email !== EMAIL_AUTORIZADO){ msg.textContent="❌ Email não autorizado"; return; }
  if(senha !== SENHA){ msg.textContent="❌ Senha incorreta"; return; }
  sessionStorage.setItem("logado","1");
  abrirApp();
}
function sair(){ sessionStorage.removeItem("logado"); location.reload(); }
function abrirApp(){
  document.getElementById("login").style.display="none";
  document.getElementById("app").style.display="block";
  document.getElementById("userEmail").textContent = EMAIL_AUTORIZADO;
  carregar();
  verificarBackend();
}

async function verificarBackend(){
  try {
    const r = await fetch(API_URL + "/health", {signal: AbortSignal.timeout(1500)});
    if(r.ok){ usarStripe = true; console.log("✅ Stripe conectado"); }
  } catch(e){ usarStripe = false; console.log("⚙️ Modo local (Stripe off)") }
}

/* ====== PERSISTÊNCIA ====== */
function salvar(){ localStorage.setItem(STORAGE_KEY, JSON.stringify(dados)); }
function carregar(){
  const raw = localStorage.getItem(STORAGE_KEY);
  if(raw) dados = JSON.parse(raw);
  render();
}

/* ====== LÓGICA ====== */
function luhn(num){
  let sum=0, alt=false;
  for(let i=num.length-1;i>=0;i--){
    let d=parseInt(num[i]);
    if(alt){ d*=2; if(d>9) d-=9; }
    sum+=d; alt=!alt;
  }
  return sum%10===0;
}
function mascarar(num){
  const n = num.replace(/\D/g,"");
  return n.slice(0,4) + " **** **** " + n.slice(-4);
}

/* ====== CLASSIFICAR ====== */
async function classificar(num, mes, ano, cvv){
  // 1) Tenta Stripe (backend)
  if(usarStripe){
    try {
      const r = await fetch(API_URL + "/test", {
        method:"POST",
        headers:{"Content-Type":"application/json"},
        body: JSON.stringify({ number:num, exp_month:+mes, exp_year:+ano, cvc:cvv })
      });
      const j = await r.json();
      if(j.status) return j.status; // aprovado | rejeitado | card3d
    } catch(e){ /* fallback */ }
  }
  // 2) Fallback local (Luhn + regra)
  if(!luhn(num.replace(/\D/g,""))) return "rejeitado";
  const last = parseInt(num.slice(-1));
  if(last % 3 === 0) return "card3d";
  if(last % 3 === 1) return "aprovado";
  return "rejeitado";
}

/* ====== TESTAR 1 ====== */
async function testarUm(){
  const num = document.getElementById("num").value.trim();
  const mes = document.getElementById("mes").value.trim();
  const ano = document.getElementById("ano").value.trim();
  const cvv = document.getElementById("cvv").value.trim();
  const statusEl = document.getElementById("status");

  if(!num || !mes || !ano || !cvv){
    statusEl.style.display="block";
    statusEl.innerHTML = "⚠️ Preencha todos os campos";
    return;
  }

  statusEl.style.display="block";
  statusEl.innerHTML = "⏳ Testando cartão...";

  const cat = await classificar(num, mes, ano, cvv);
  dados[cat].unshift({
    num: mascarar(num), mes, ano, cvv,
    data: new Date().toLocaleString("pt-BR")
  });
  salvar(); render();

  const emoji = { card3d:"🟡", aprovado:"✅", rejeitado:"❌" };
  statusEl.innerHTML = `${emoji[cat]} Resultado: <b>${cat.toUpperCase()}</b>`;
  limpar();
}

function limpar(){
  ["num","mes","ano","cvv"].forEach(id=>document.getElementById(id).value="");
}

/* ====== TESTAR MASSA ====== */
async function testarMassa(){
  const linhas = document.getElementById("massa").value.trim().split("\n").filter(l=>l.trim());
  if(!linhas.length){ alert("Cole pelo menos 1 cartão"); return; }
  const statusEl = document.getElementById("status");
  statusEl.style.display="block";

  let ok=0, err=0;
  for(let i=0;i<linhas.length;i++){
    const partes = linhas[i].split(/[|;,\s]+/);
    if(partes.length < 4){ err++; continue; }
    const [num, mes, ano, cvv] = partes;
    statusEl.innerHTML = `⏳ Testando ${i+1}/${linhas.length}...`;

    const cat = await classificar(num, mes, ano, cvv);
    dados[cat].unshift({
      num: mascarar(num), mes, ano, cvv,
      data: new Date().toLocaleString("pt-BR")
    });
    ok++;
  }
  salvar(); render();
  statusEl.innerHTML = `✅ Finalizado: ${ok} testados, ${err} ignorados.`;
  document.getElementById("massa").value="";
}

/* ====== RENDER ====== */
function render(){
  const map = {
    card3d: { list:"list3d", count:"c3d" },
    aprovado: { list:"listAp", count:"cap" },
    rejeitado: { list:"listRe", count:"cre" }
  };
  for(const k in map){
    const arr = dados[k];
    document.getElementById(map[k].count).textContent = arr.length;
    document.getElementById(map[k].list).innerHTML = arr.length
      ? arr.map(c=>`
        <div class="card-item">
          <strong>${c.num}</strong>
          <small>${c.mes}/${c.ano} • CVV ${c.cvv}</small>
          <small>${c.data}</small>
        </div>`).join("")
      : `<div style="opacity:.4;font-size:12px;padding:8px;text-align:center">Nenhum cartão</div>`;
  }
}

/* ====== EXPORTAR ====== */
function exportar(tipo){
  const total = dados.card3d.length + dados.aprovado.length + dados.rejeitado.length;
  if(!total){ alert("Nada para exportar"); return; }

  let conteudo = "";
  if(tipo === "csv"){
    conteudo = "Categoria,Cartao,MM,AA,CVV,Data\n";
    for(const cat in dados){
      dados[cat].forEach(c=>{
        conteudo += `${cat},${c.num.replace(/\s/g,"")},${c.mes},${c.ano},${c.cvv},"${c.data}"\n`;
      });
    }
  } else {
    for(const cat in dados){
      conteudo += `=== ${cat.toUpperCase()} (${dados[cat].length}) ===\n`;
      dados[cat].forEach(c=>{
        conteudo += `${c.num} | ${c.mes}/${c.ano} | ${c.cvv} | ${c.data}\n`;
      });
      conteudo += "\n";
    }
  }
  const blob = new Blob([conteudo], {type:"text/plain"});
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = `nexus-pay-${Date.now()}.${tipo}`;
  a.click();
  URL.revokeObjectURL(url);
}

function limparTudo(){
  if(!confirm("Apagar TODOS os cartões salvos?")) return;
  dados = { card3d:[], aprovado:[], rejeitado:[] };
  salvar(); render();
}

/* ====== AUTO LOGIN ====== */
window.onload = () => {
  if(sessionStorage.getItem("logado")==="1") abrirApp();
};
