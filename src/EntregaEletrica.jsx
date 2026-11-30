import React, { useState, useEffect, useRef } from 'react';
import {
  Zap,
  MapPin,
  Bike,
  ShieldCheck,
  Lock,
  Unlock,
  Clock,
  Copy,
  Check,
  Package,
  Plus,
  Wallet,
  Bell,
  LogOut,
  Send,
  MessageCircle,
  CheckCircle2,
  Navigation,
  Crosshair,
  XCircle,
  UserCheck,
  FileText,
  Camera,
  Image as ImageIcon,
  Eye,
  EyeOff,
  X,
  Scale,
  QrCode,
  Sparkles,
  KeyRound,
  ShieldAlert,
  Smartphone,
  LogIn
} from 'lucide-react';
import { initializeApp, getApps, getApp } from 'firebase/app';
import {
  getFirestore,
  collection,
  doc,
  setDoc,
  onSnapshot,
  query,
  orderBy,
  runTransaction
} from 'firebase/firestore';
import { getAuth, GoogleAuthProvider, signInWithPopup } from "firebase/auth";
import PedidoChat from "./PedidoChat.jsx";
// Configuração oficial do seu projeto Firebase embutida
const DEFAULT_FIREBASE_CONFIG = {
  apiKey: "AIzaSyBWbMLiBwSgkBRWwDSiBeWRzUpj00kq1pU",
  authDomain: "entrega-eletrica.firebaseapp.com",
  projectId: "entrega-eletrica",
  storageBucket: "entrega-eletrica.firebasestorage.app",
  messagingSenderId: "872728062903",
  appId: "1:872728062903:web:b32a6aac261f99e19e1632"
};

const ADMIN_PIN = "582712";

// Bairros de Muriaé - MG com coordenadas aproximadas para cálculo real de distância
const BAIRROS_MURIAE = [
  { nome: "Centro", lat: -21.1306, lng: -42.3663 },
  { nome: "Barra", lat: -21.1394, lng: -42.3578 },
  { nome: "Porto", lat: -21.1245, lng: -42.3612 },
  { nome: "Dornelas", lat: -21.1208, lng: -42.3755 },
  { nome: "São Cristóvão", lat: -21.1262, lng: -42.3768 },
  { nome: "Safira", lat: -21.1435, lng: -42.3692 },
  { nome: "Gávea", lat: -21.1502, lng: -42.3645 },
  { nome: "Santana", lat: -21.1355, lng: -42.3515 },
  { nome: "Armação", lat: -21.1332, lng: -42.3735 },
  { nome: "Encoberta", lat: -21.1195, lng: -42.3652 },
  { nome: "Planalto", lat: -21.1475, lng: -42.3522 },
  { nome: "Colety", lat: -21.1415, lng: -42.3638 },
  { nome: "Inconfidência", lat: -21.1158, lng: -42.3712 },
  { nome: "Aeroporto", lat: -21.1125, lng: -42.3855 },
  { nome: "Primavera", lat: -21.1378, lng: -42.3792 }
];

const ENTREGADORES_INICIAIS = [
  {
    id: "ent_lucas",
    nome: "Lucas Oliveira",
    rg: "MG-14.552.890",
    cpf: "112.334.556-78",
    senhaHash: "123456",
    fotoDocumento: "",
    whatsapp: "32999123456",
    chavePix: "+5532999123456",
    veiculo: "Oggi Big Wheel 8.3 E-Bike 350W",
    categoria: "Bicicleta Elétrica",
    potenciaW: 350,
    velMax: 32,
    status: "APROVADO",
    creditos: 30.0,
    passeLivre: false,
    online: true,
    lat: -21.1306,
    lng: -42.3663,
    gpsAtualizadoEm: null
  },
  {
    id: "ent_rafael",
    nome: "Rafael Mendes",
    rg: "MG-18.901.234",
    cpf: "223.445.667-89",
    senhaHash: "123456",
    fotoDocumento: "",
    whatsapp: "32988457890",
    chavePix: "rafael.entregas@pix.com",
    veiculo: "Patinete Elétrico Foston S10 Ultra 800W",
    categoria: "Autopropelido",
    potenciaW: 800,
    velMax: 30,
    status: "PENDENTE",
    creditos: 15.0,
    passeLivre: false,
    online: false,
    lat: null,
    lng: null,
    gpsAtualizadoEm: null
  }
];

const CLAUSULAS_REGULAMENTO = [
  {
    titulo: "1. Natureza Tecnológica da Plataforma",
    texto:
      "O aplicativo Entrega Elétrica atua exclusivamente como ferramenta digital de aproximação entre solicitantes de entregas rápidas em Muriaé - MG e condutores autônomos de veículos elétricos leves enquadrados na Resolução CONTRAN nº 996/2023 (bicicletas elétricas até 1000W / 32 km/h e equipamentos autopropelidos). Não existe vínculo empregatício, societário, subordinação ou exclusividade entre a plataforma e os entregadores."
  },
  {
    titulo: "2. Isenção Total por Acidentes, Trânsito e Ocorrências",
    texto:
      "A plataforma e seus administradores NÃO se responsabilizam, em nenhuma hipótese, por acidentes de trânsito, quedas, colisões, atropelamentos, infrações às leis de trânsito, multas, apreensão de veículos, falhas mecânicas/elétricas, problemas de bateria, intempéries climáticas, condições das vias públicas ou quaisquer danos físicos, morais ou materiais sofridos ou causados por entregadores, clientes ou terceiros durante o deslocamento."
  },
  {
    titulo: "3. Responsabilidade sobre Carga, Conteúdo e Prazos",
    texto:
      "O cliente é integralmente responsável pela veracidade e legalidade do objeto transportado, sendo expressamente proibido o envio de produtos ilícitos, inflamáveis, explosivos, armas, dinheiro em espécie não declarado ou itens frágeis sem embalagem adequada. A plataforma não responde por extravio, avaria, roubo, furto ou atrasos decorrentes de trânsito ou força maior."
  },
  {
    titulo: "4. Pagamentos Diretos e Créditos de Uso",
    texto:
      "O valor da entrega é pago 100% diretamente entre cliente e entregador (via PIX direto ou dinheiro). Os créditos pré-pagos ou planos de Passe Livre adquiridos pelos entregadores destinam-se exclusivamente ao custeio de uso tecnológico do sistema e não garantem volume mínimo de chamadas."
  },
  {
    titulo: "5. Veracidade Cadastral, Segurança 2FA e LGPD",
    texto:
      "O usuário declara sob as penas da lei que o nome completo, RG, CPF, WhatsApp e foto de documento enviados são autênticos e próprios, autorizando seu armazenamento para segurança operacional, validação em duas etapas (2FA), auditoria antifraude e cumprimento legal, nos termos da Lei Geral de Proteção de Dados (Lei nº 13.709/2018)."
  }
];

function limparDocumento(docStr) {
  return String(docStr || "").replace(/\D/g, "");
}

function formatarCpf(valor) {
  const d = limparDocumento(valor).slice(0, 11);
  if (d.length <= 3) return d;
  if (d.length <= 6) return `${d.slice(0, 3)}.${d.slice(3)}`;
  if (d.length <= 9) return `${d.slice(0, 3)}.${d.slice(3, 6)}.${d.slice(6)}`;
  return `${d.slice(0, 3)}.${d.slice(3, 6)}.${d.slice(6, 9)}-${d.slice(9)}`;
}

// Gera código numérico de 6 dígitos para verificação em 2 etapas (2FA)
function gerarCodigo2FA() {
  return String(Math.floor(100000 + Math.random() * 900000));
}

// Validação matemática oficial dos 2 dígitos verificadores do CPF (Receita Federal)
function validarCpfReal(cpfStr) {
  const cpf = limparDocumento(cpfStr);
  if (cpf.length !== 11) return false;
  if (/^(\d)\1{10}$/.test(cpf)) return false;

  let soma = 0;
  for (let i = 0; i < 9; i++) {
    soma += parseInt(cpf.charAt(i), 10) * (10 - i);
  }
  let resto = (soma * 10) % 11;
  if (resto === 10 || resto === 11) resto = 0;
  if (resto !== parseInt(cpf.charAt(9), 10)) return false;

  soma = 0;
  for (let i = 0; i < 10; i++) {
    soma += parseInt(cpf.charAt(i), 10) * (11 - i);
  }
  resto = (soma * 10) % 11;
  if (resto === 10 || resto === 11) resto = 0;
  if (resto !== parseInt(cpf.charAt(10), 10)) return false;

  return true;
}

// Validação estrutural de RG
function validarRgReal(rgStr) {
  const alfanum = String(rgStr || "").replace(/[^a-zA-Z0-9]/g, "");
  const digitos = limparDocumento(rgStr);
  if (alfanum.length < 6 || digitos.length < 5) return false;
  if (/^(\d)\1+$/.test(digitos)) return false;
  if ("01234567890".includes(digitos) || "9876543210".includes(digitos)) return false;
  return true;
}

// Compacta imagem selecionada da câmera/galeria para Base64 leve
function processarImagemDocumento(file) {
  return new Promise((resolve, reject) => {
    if (!file) {
      reject(new Error("Nenhum arquivo selecionado."));
      return;
    }
    const reader = new FileReader();
    reader.onload = (ev) => {
      const img = new Image();
      img.onload = () => {
        const canvas = document.createElement("canvas");
        const maxLargura = 720;
        const escala = img.width > maxLargura ? maxLargura / img.width : 1;
        canvas.width = Math.round(img.width * escala);
        canvas.height = Math.round(img.height * escala);
        const ctx = canvas.getContext("2d");
        ctx.drawImage(img, 0, 0, canvas.width, canvas.height);
        const dataUrl = canvas.toDataURL("image/jpeg", 0.68);
        resolve(dataUrl);
      };
      img.onerror = () => reject(new Error("Falha ao carregar imagem."));
      img.src = ev.target.result;
    };
    reader.onerror = () => reject(new Error("Falha ao ler arquivo."));
    reader.readAsDataURL(file);
  });
}

// Fórmula de Haversine para distância real (km) com fator de trajeto urbano (1.28x)
function calcularDistanciaKm(lat1, lon1, lat2, lon2) {
  const R = 6371;
  const dLat = ((lat2 - lat1) * Math.PI) / 180;
  const dLon = ((lon2 - lon1) * Math.PI) / 180;
  const a =
    Math.sin(dLat / 2) * Math.sin(dLat / 2) +
    Math.cos((lat1 * Math.PI) / 180) *
      Math.cos((lat2 * Math.PI) / 180) *
      Math.sin(dLon / 2) *
      Math.sin(dLon / 2);
  const c = 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
  const linhaReta = R * c;
  return Math.max(1.0, Number((linhaReta * 1.28).toFixed(1)));
}

// Gerador oficial de PIX Copia e Cola (EMV BR Code - Banco Central)
function gerarPixCopiaECola({
  chave,
  nomeRecebedor,
  cidade = "MURIAE",
  valor,
  txid = "***"
}) {
  const pad2 = (n) => String(n).padStart(2, "0");
  const limparTexto = (txt, max) =>
    (txt || "RECEBEDOR")
      .normalize("NFD")
      .replace(/[\u0300-\u036f]/g, "")
      .replace(/[^a-zA-Z0-9 ]/g, "")
      .toUpperCase()
      .trim()
      .slice(0, max) || "RECEBEDOR";

  const chaveLimpa = String(chave || "").trim();
  const nomeLimpo = limparTexto(nomeRecebedor, 25);
  const cidadeLimpa = limparTexto(cidade, 15);
  const valorFormatado = Number(valor || 0).toFixed(2);
  const txidLimpo =
    String(txid || "***")
      .replace(/[^a-zA-Z0-9*]/g, "")
      .slice(0, 25) || "***";

  const gui = "0014br.gov.bcb.pix";
  const campoChave = `01${pad2(chaveLimpa.length)}${chaveLimpa}`;
  const merchantAccountInfo = `26${pad2(gui.length + campoChave.length)}${gui}${campoChave}`;
  const campoTxid = `05${pad2(txidLimpo.length)}${txidLimpo}`;
  const additionalDataField = `62${pad2(campoTxid.length)}${campoTxid}`;

  const payloadSemCrc = [
    "000201",
    merchantAccountInfo,
    "52040000",
    "5303986",
    `54${pad2(valorFormatado.length)}${valorFormatado}`,
    "5802BR",
    `59${pad2(nomeLimpo.length)}${nomeLimpo}`,
    `60${pad2(cidadeLimpa.length)}${cidadeLimpa}`,
    additionalDataField,
    "6304"
  ].join("");

  let crc = 0xffff;
  for (let i = 0; i < payloadSemCrc.length; i++) {
    crc ^= payloadSemCrc.charCodeAt(i) << 8;
    for (let j = 0; j < 8; j++) {
      if ((crc & 0x8000) !== 0) {
        crc = ((crc << 1) ^ 0x1021) & 0xffff;
      } else {
        crc = (crc << 1) & 0xffff;
      }
    }
  }
  const crcHex = crc.toString(16).toUpperCase().padStart(4, "0");
  return `${payloadSemCrc}${crcHex}`;
}

// Valida comprovante ou payload PIX para liberação automática de crédito
function validarComprovanteOuPayloadPix(textoColado, valorEsperado, chaveAdmin) {
  const limpo = String(textoColado || "").trim();
  if (limpo.length < 15)
    return { ok: false, motivo: "Cole o código PIX ou texto do comprovante." };

  const valorStrPonto = Number(valorEsperado).toFixed(2);
  const valorStrVirgula = valorStrPonto.replace(".", ",");
  const semAcento = limpo
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toUpperCase();

  if (limpo.startsWith("000201") && limpo.includes("BR.GOV.BCB.PIX") && limpo.length >= 60) {
    const temChave = chaveAdmin ? limpo.includes(chaveAdmin.trim()) : true;
    const temValor = limpo.includes(valorStrPonto);
    if (temChave && temValor) {
      return { ok: true, origem: "BRCODE_VALIDADO" };
    }
  }

  const temEndToEnd = /E[0-9]{8}[0-9A-Z]{23}/.test(semAcento);
  const temPalavraComprovante =
    semAcento.includes("COMPROVANTE") ||
    semAcento.includes("TRANSFERENCIA") ||
    semAcento.includes("PIX") ||
    semAcento.includes("PAGAMENTO");
  const temValorNoTexto =
    limpo.includes(valorStrPonto) || limpo.includes(valorStrVirgula);

  if (temEndToEnd || (temPalavraComprovante && temValorNoTexto)) {
    return { ok: true, origem: "COMPROVANTE_VALIDADO" };
  }

  return {
    ok: false,
    motivo: `Não identificamos o valor R$ ${valorStrVirgula} ou o comprovante PIX válido no texto colado.`
  };
}

// Dispara notificação nativa na barra do Android (suporta Capacitor LocalNotifications e Web Notification API)
async function solicitarPermissaoNotificacaoNativa() {
  try {
    const capPlugins = window?.Capacitor?.Plugins;
    if (capPlugins?.LocalNotifications) {
      const perm = await capPlugins.LocalNotifications.checkPermissions();
      if (perm?.display !== "granted") {
        await capPlugins.LocalNotifications.requestPermissions();
      }
      if (capPlugins.LocalNotifications.createChannel) {
        await capPlugins.LocalNotifications.createChannel({
          id: "chamados_entrega_eletrica",
          name: "Chamados Entrega Elétrica",
          description: "Alertas sonoros de novas corridas em Muriaé",
          importance: 5,
          visibility: 1,
          vibration: true
        });
      }
      return true;
    }
    if ("Notification" in window && Notification.permission !== "granted") {
      const res = await Notification.requestPermission();
      return res === "granted";
    }
    return "Notification" in window && Notification.permission === "granted";
  } catch (e) {
    return false;
  }
}

async function dispararNotificacaoChamadoNativo(pedido) {
  const titulo = `⚡ Nova Entrega: R$ ${Number(pedido.valor || 0).toFixed(2)}`;
  const corpo = `${pedido.coletaBairro} → ${pedido.entregaBairro} • ${pedido.descricao} (${pedido.distanciaKm} km)`;

  try {
    if ("vibrate" in navigator) {
      navigator.vibrate([300, 150, 300, 150, 450]);
    }
  } catch (e) {}

  try {
    const capPlugins = window?.Capacitor?.Plugins;
    if (capPlugins?.LocalNotifications) {
      await capPlugins.LocalNotifications.schedule({
        notifications: [
          {
            id: Math.floor(Date.now() % 2147483000),
            title: titulo,
            body: corpo,
            channelId: "chamados_entrega_eletrica",
            schedule: { at: new Date(Date.now() + 150) },
            smallIcon: "ic_stat_icon_config_sample",
            ongoing: false,
            autoCancel: true
          }
        ]
      });
      return;
    }
  } catch (e) {}

  try {
    if ("Notification" in window && Notification.permission === "granted") {
      new Notification(titulo, {
        body: corpo,
        tag: pedido.id,
        renotify: true
      });
    }
  } catch (e) {}
}

// Alerta sonoro nativo via Web Audio API
function tocarAlertaSonoro() {
  try {
    const AudioCtx = window.AudioContext || window.webkitAudioContext;
    if (!AudioCtx) return;
    const ctx = new AudioCtx();
    const notas = [880, 1174.66, 1318.51];
    notas.forEach((freq, idx) => {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = "sine";
      osc.frequency.setValueAtTime(freq, ctx.currentTime + idx * 0.14);
      gain.gain.setValueAtTime(0.25, ctx.currentTime + idx * 0.14);
      gain.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + idx * 0.14 + 0.35);
      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start(ctx.currentTime + idx * 0.14);
      osc.stop(ctx.currentTime + idx * 0.14 + 0.36);
    });
  } catch (e) {}
}

export default function EntregaEletrica() {
  const [abaAtiva, setAbaAtiva] = useState("cliente");
  const [adminDesbloqueado, setAdminDesbloqueado] = useState(false);
  const [modalSenhaAberto, setModalSenhaAberto] = useState(false);
  const [senhaDigitada, setSenhaDigitada] = useState("");
  const [erroSenha, setErroSenha] = useState("");
  const [fotoModalAmpliada, setFotoModalAmpliada] = useState(null);
  const [modalRegulamentoAberto, setModalRegulamentoAberto] = useState(false);

  // Controle de 5 toques secretos no título
  const cliquesSecretosRef = useRef([]);

  // Estado do Firebase
  const [db, setDb] = useState(null);
  const [nuvemAtiva, setNuvemAtiva] = useState(false);

  // Configurações globais da plataforma
  const [taxaPlataforma, setTaxaPlataforma] = useState(15);
  const [adminPixChave, setAdminPixChave] = useState(() => {
    return localStorage.getItem("ee_admin_pix_chave") || "";
  });
  const [adminPixNome, setAdminPixNome] = useState(() => {
    return localStorage.getItem("ee_admin_pix_nome") || "PAULO CESAR SILVA";
  });
  const [adminWhatsapp, setAdminWhatsapp] = useState(() => {
    return localStorage.getItem("ee_admin_whatsapp") || "";
  });
  const [configSalvaAviso, setConfigSalvaAviso] = useState(false);

  // Dados principais
  const [entregadores, setEntregadores] = useState(() => {
    const salvo = localStorage.getItem("ee_entregadores_v9");
    return salvo ? JSON.parse(salvo) : ENTREGADORES_INICIAIS;
  });

  const [clientesCadastrados, setClientesCadastrados] = useState(() => {
    const salvo = localStorage.getItem("ee_clientes_v9");
    return salvo ? JSON.parse(salvo) : [];
  });

  const [recargasCreditos, setRecargasCreditos] = useState(() => {
    const salvo = localStorage.getItem("ee_recargas_v9");
    return salvo ? JSON.parse(salvo) : [];
  });

  const [pedidos, setPedidos] = useState(() => {
    const salvo = localStorage.getItem("ee_pedidos_v9");
    return salvo ? JSON.parse(salvo) : [];
  });

  const [recusasPorEntregador, setRecusasPorEntregador] = useState(() => {
    const salvo = localStorage.getItem("ee_recusas_v9");
    return salvo ? JSON.parse(salvo) : {};
  });

  // ================= PORTÃO DE ACESSO: SENHA + VERIFICAÇÃO EM 2 ETAPAS (2FA) =================
  const [sessaoUsuario, setSessaoUsuario] = useState(() => {
    const salvo = localStorage.getItem("ee_sessao_autenticada_v9");
    return salvo ? JSON.parse(salvo) : null;
  });

  // Modo da tela de acesso: "login" | "cadastro" | "2fa"
  const [modoAuth, setModoAuth] = useState("login");
  const [tipoContaAuth, setTipoContaAuth] = useState("cliente"); // "cliente" | "entregador"
  const [mostrarSenhaAuth, setMostrarSenhaAuth] = useState(false);

  // Campos de Login (Etapa 1: CPF + Senha)
  const [loginCpf, setLoginCpf] = useState("");
  const [loginSenha, setLoginSenha] = useState("");
  const [erroAuth, setErroAuth] = useState("");

  // Estado da Etapa 2 (2FA - Código de 6 dígitos)
  const [desafio2FA, setDesafio2FA] = useState(null);
  const [codigo2FADigitado, setCodigo2FADigitado] = useState("");
  const [erro2FA, setErro2FA] = useState("");

  // Campos de Cadastro Inicial (Cliente ou Entregador) com Senha Obrigatória
  const [cadastroForm, setCadastroForm] = useState({
    nome: "",
    rg: "",
    cpf: "",
    whatsapp: "",
    senha: "",
    confirmarSenha: "",
    fotoDocumento: "",
    chavePix: "",
    veiculo: "",
    categoria: "Bicicleta Elétrica",
    potenciaW: 350,
    velMax: 32,
    aceitouRegulamento: false
  });
  const [processandoFotoAuth, setProcessandoFotoAuth] = useState(false);
  const handleEntrarComGoogle = async () => {
  try {
    setErroAuth("");

    try {
      const testeKey = "__ee_storage_test__";
      sessionStorage.setItem(testeKey, "1");
      sessionStorage.removeItem(testeKey);
    } catch {
      setErroAuth(
        "O navegador bloqueou o armazenamento temporário. Abra fora de aba anónima ou entre com CPF e senha."
      );
      return;
    }

    const auth = getAuth();
    const provider = new GoogleAuthProvider();
    provider.setCustomParameters({ prompt: "select_account" });

    const res = await signInWithPopup(auth, provider);
    const user = res.user;

    const jaExiste =
      clientesCadastrados.find((c) => c.email === user.email) ||
      entregadores.find((e) => e.email === user.email);

    const dadosSessao = jaExiste || {
      id: user.uid,
      nome: user.displayName || "Usuário Google",
      email: user.email || "",
      foto: user.photoURL || "",
      tipo: tipoContaAuth || "cliente",
      cpf: "",
      loginGoogle: true,
    };

    localStorage.setItem("ee_sessao_autenticada_v9", JSON.stringify(dadosSessao));
    setSessaoUsuario(dadosSessao);
  } catch (err) {
    console.error("Erro Google Auth:", err);
    const codigo = err?.code || "";

    if (codigo === "auth/web-storage-unsupported" || String(err?.message || "").includes("sessionStorage")) {
      setErroAuth(
        "Armazenamento de sessão indisponível neste navegador/WebView. Use o acesso com CPF e senha."
      );
    } else if (codigo === "auth/popup-blocked") {
      setErroAuth("O navegador bloqueou a janela do Google. Permita pop-ups e tente novamente.");
    } else if (codigo === "auth/popup-closed-by-user") {
      setErroAuth("A janela de login do Google foi fechada antes de concluir.");
    } else {
      setErroAuth("Não foi possível entrar com o Google neste aparelho.");
    }
  }
};



  // Estado da Aba Cliente
  const [coletaBairro, setColetaBairro] = useState("Centro");
  const [entregaBairro, setEntregaBairro] = useState("Barra");
  const [coletaCoords, setColetaCoords] = useState(null);
  const [buscandoGpsCliente, setBuscandoGpsCliente] = useState(false);
  const [enderecoColeta, setEnderecoColeta] = useState("");
  const [enderecoEntrega, setEnderecoEntrega] = useState("");
  const [descricaoPacote, setDescricaoPacote] = useState("");
  const [metodoPagamento, setMetodoPagamento] = useState("PIX Direto ao Entregador");
  const [pedidoAtivoId, setPedidoAtivoId] = useState(
    () => localStorage.getItem("ee_meu_pedido_v9") || ""
  );
  const [tipoCopiado, setTipoCopiado] = useState("");

  // Estado da Aba Entregador
  const [gpsStatusEntregador, setGpsStatusEntregador] = useState("inativo");

  // Modal de Compra de Créditos PIX do Entregador
  const [modalComprarCreditoAberto, setModalComprarCreditoAberto] = useState(false);
  const [valorRecargaEscolhido, setValorRecargaEscolhido] = useState(30);
  const [codigoRecargaAtual, setCodigoRecargaAtual] = useState("");
  const [comprovanteColado, setComprovanteColado] = useState("");
  const [erroConfirmacaoPix, setErroConfirmacaoPix] = useState("");
  const [sucessoConfirmacaoPix, setSucessoConfirmacaoPix] = useState("");

  const pedidosNotificadosRef = useRef(new Set());
  const cargaInicialPedidosRef = useRef(true);

  // Inicializa Firebase automaticamente ao abrir o app
  useEffect(() => {
    try {
      const app = getApps().length ? getApp() : initializeApp(DEFAULT_FIREBASE_CONFIG);
      const firestore = getFirestore(app);
      setDb(firestore);
      setNuvemAtiva(true);
    } catch (err) {
      console.error("Erro ao iniciar Firebase:", err);
      setNuvemAtiva(false);
    }
  }, []);

  // Sincronização em tempo real com Firestore
  useEffect(() => {
    if (!db) return;

    const unsubPedidos = onSnapshot(
      query(collection(db, "pedidos"), orderBy("criadoEm", "desc")),
      (snapshot) => {
        const lista = snapshot.docs.map((d) => ({ id: d.id, ...d.data() }));
        setPedidos(lista);
        localStorage.setItem("ee_pedidos_v9", JSON.stringify(lista));
        setNuvemAtiva(true);

        const aguardandoLista = lista.filter((p) => p.status === "aguardando");
        if (cargaInicialPedidosRef.current) {
          aguardandoLista.forEach((p) => pedidosNotificadosRef.current.add(p.id));
          cargaInicialPedidosRef.current = false;
        } else {
          let novosPedidos = [];
          aguardandoLista.forEach((p) => {
            if (!pedidosNotificadosRef.current.has(p.id)) {
              pedidosNotificadosRef.current.add(p.id);
              novosPedidos.push(p);
            }
          });
          if (novosPedidos.length > 0) {
            tocarAlertaSonoro();
            novosPedidos.forEach((np) => {
              dispararNotificacaoChamadoNativo(np);
            });
          }
        }
      },
      () => setNuvemAtiva(false)
    );

    const unsubEntregadores = onSnapshot(
      collection(db, "entregadores"),
      (snapshot) => {
        if (snapshot.empty) {
          ENTREGADORES_INICIAIS.forEach((ent) => {
            setDoc(doc(db, "entregadores", ent.id), ent).catch(() => {});
          });
        } else {
          const lista = snapshot.docs.map((d) => ({ id: d.id, ...d.data() }));
          setEntregadores(lista);
          localStorage.setItem("ee_entregadores_v9", JSON.stringify(lista));
        }
      },
      () => {}
    );

    const unsubClientes = onSnapshot(
      collection(db, "clientes"),
      (snapshot) => {
        if (!snapshot.empty) {
          const lista = snapshot.docs.map((d) => ({ id: d.id, ...d.data() }));
          setClientesCadastrados(lista);
          localStorage.setItem("ee_clientes_v9", JSON.stringify(lista));
        }
      },
      () => {}
    );

    const unsubRecargas = onSnapshot(
      query(collection(db, "recargas"), orderBy("criadoEm", "desc")),
      (snapshot) => {
        const lista = snapshot.docs.map((d) => ({ id: d.id, ...d.data() }));
        setRecargasCreditos(lista);
        localStorage.setItem("ee_recargas_v9", JSON.stringify(lista));
      },
      () => {}
    );

    const unsubConfig = onSnapshot(
      doc(db, "config", "geral"),
      (snap) => {
        if (snap.exists()) {
          const dados = snap.data();
          if (typeof dados.taxaPlataforma === "number") {
            setTaxaPlataforma(dados.taxaPlataforma);
          }
          if (typeof dados.adminPixChave === "string") {
            setAdminPixChave(dados.adminPixChave);
            localStorage.setItem("ee_admin_pix_chave", dados.adminPixChave);
          }
          if (typeof dados.adminPixNome === "string" && dados.adminPixNome) {
            setAdminPixNome(dados.adminPixNome);
            localStorage.setItem("ee_admin_pix_nome", dados.adminPixNome);
          }
          if (typeof dados.adminWhatsapp === "string") {
            setAdminWhatsapp(dados.adminWhatsapp);
            localStorage.setItem("ee_admin_whatsapp", dados.adminWhatsapp);
          }
        }
      },
      () => {}
    );

    return () => {
      unsubPedidos();
      unsubEntregadores();
      unsubClientes();
      unsubRecargas();
      unsubConfig();
    };
  }, [db]);

  // Perfil autenticado atual (Cliente ou Entregador)
  const perfilCliente =
    sessaoUsuario?.tipo === "cliente"
      ? clientesCadastrados.find((c) => c.id === sessaoUsuario.id) || sessaoUsuario
      : null;

  const entregadorAtual =
    sessaoUsuario?.tipo === "entregador"
      ? entregadores.find((e) => e.id === sessaoUsuario.id) || null
      : null;

  // Rastreamento GPS real do entregador enquanto estiver ONLINE
  useEffect(() => {
    if (
      !entregadorAtual ||
      !entregadorAtual.online ||
      entregadorAtual.status !== "APROVADO"
    ) {
      setGpsStatusEntregador("inativo");
      return;
    }

    if (!("geolocation" in navigator)) {
      setGpsStatusEntregador("erro");
      return;
    }

    solicitarPermissaoNotificacaoNativa();

    let wakeLockSentinel = null;
    const ativarWakeLock = async () => {
      try {
        if ("wakeLock" in navigator && !wakeLockSentinel) {
          wakeLockSentinel = await navigator.wakeLock.request("screen");
        }
      } catch (e) {}
    };
    ativarWakeLock();

    const aoMudarVisibilidade = () => {
      if (document.visibilityState === "visible") {
        ativarWakeLock();
      }
    };
    document.addEventListener("visibilitychange", aoMudarVisibilidade);

    // Ativa notificação persistente de serviço em segundo plano se o plugin Capacitor estiver instalado
    try {
      const fg = window?.Capacitor?.Plugins?.ForegroundService;
      if (fg?.startForegroundService) {
        fg.startForegroundService({
          id: 9962023,
          title: "Entrega Elétrica • ONLINE",
          body: "Aguardando chamados em Muriaé - MG...",
          smallIcon: "ic_stat_icon_config_sample"
        }).catch(() => {});
      }
    } catch (e) {}

    let ultimoEnvio = 0;
    const watchId = navigator.geolocation.watchPosition(
      async (pos) => {
        setGpsStatusEntregador("ativo");
        const agora = Date.now();
        if (agora - ultimoEnvio < 8000) return;
        ultimoEnvio = agora;

        const lat = Number(pos.coords.latitude.toFixed(6));
        const lng = Number(pos.coords.longitude.toFixed(6));

        if (db) {
          try {
            await setDoc(
              doc(db, "entregadores", entregadorAtual.id),
              { lat, lng, gpsAtualizadoEm: agora },
              { merge: true }
            );
          } catch (e) {}
        }
      },
      () => {
        setGpsStatusEntregador("erro");
      },
      { enableHighAccuracy: true, maximumAge: 5000, timeout: 15000 }
    );

    return () => {
      navigator.geolocation.clearWatch(watchId);
      document.removeEventListener("visibilitychange", aoMudarVisibilidade);
      try {
        if (wakeLockSentinel) wakeLockSentinel.release();
      } catch (e) {}
      try {
        const fg = window?.Capacitor?.Plugins?.ForegroundService;
        if (fg?.stopForegroundService) {
          fg.stopForegroundService().catch(() => {});
        }
      } catch (e) {}
    };
  }, [db, entregadorAtual?.id, entregadorAtual?.online, entregadorAtual?.status]);

  // ================= FUNÇÕES DE LOGIN + VERIFICAÇÃO EM 2 ETAPAS (2FA) =================
  const iniciarVerificacao2FA = ({ usuario, tipo, origemAcao }) => {
    const codigo = gerarCodigo2FA();
    setDesafio2FA({
      usuario,
      tipo,
      origemAcao,
      codigo,
      expiraEm: Date.now() + 5 * 60 * 1000
    });
    setCodigo2FADigitado("");
    setErro2FA("");
    setModoAuth("2fa");
  };

  const handleEtapa1Login = (e) => {
    e.preventDefault();
    const cpfLimpo = limparDocumento(loginCpf);
    const senha = loginSenha.trim();

    if (cpfLimpo.length !== 11) {
      setErroAuth("Informe os 11 dígitos do CPF cadastrado.");
      return;
    }
    if (senha.length < 4) {
      setErroAuth("Informe sua senha de acesso.");
      return;
    }

    const listaBusca =
      tipoContaAuth === "cliente" ? clientesCadastrados : entregadores;

    const encontrado = listaBusca.find(
      (u) => limparDocumento(u.cpf) === cpfLimpo
    );

    if (!encontrado) {
      setErroAuth(
        `CPF não encontrado como ${
          tipoContaAuth === "cliente" ? "Cliente" : "Entregador"
        }. Faça seu cadastro primeiro.`
      );
      return;
    }

    const senhaSalva = encontrado.senhaHash || "123456";
    if (senha !== senhaSalva) {
      setErroAuth("Senha incorreta. Tente novamente.");
      return;
    }

    setErroAuth("");
    iniciarVerificacao2FA({
      usuario: encontrado,
      tipo: tipoContaAuth,
      origemAcao: "login"
    });
  };

  const handleFotoCadastroChange = async (e) => {
    const arquivo = e.target.files?.[0];
    if (!arquivo) return;
    setProcessandoFotoAuth(true);
    setErroAuth("");
    try {
      const base64 = await processarImagemDocumento(arquivo);
      setCadastroForm((prev) => ({ ...prev, fotoDocumento: base64 }));
    } catch (err) {
      setErroAuth("Não foi possível ler a foto do documento.");
    } finally {
      setProcessandoFotoAuth(false);
    }
  };

  const handleEtapa1Cadastro = async (e) => {
    e.preventDefault();
    const nomeLimpo = cadastroForm.nome.trim();
    const rgLimpo = cadastroForm.rg.trim();
    const cpfDigitos = limparDocumento(cadastroForm.cpf);
    const whatsLimpo = limparDocumento(cadastroForm.whatsapp);
    const senha = cadastroForm.senha.trim();

    if (nomeLimpo.length < 5 || !nomeLimpo.includes(" ")) {
      setErroAuth("Informe seu nome e sobrenome completos.");
      return;
    }
    if (!validarRgReal(rgLimpo)) {
      setErroAuth("RG inválido ou fictício. Informe seu RG verdadeiro.");
      return;
    }
    if (!validarCpfReal(cpfDigitos)) {
      setErroAuth("CPF inválido ou fictício. Verifique os dígitos do CPF.");
      return;
    }
    if (whatsLimpo.length < 10) {
      setErroAuth("Informe um WhatsApp válido com DDD (ex.: 32999998888) para validação 2FA.");
      return;
    }
    if (senha.length < 6) {
      setErroAuth("Crie uma senha de acesso com pelo menos 6 caracteres.");
      return;
    }
    if (senha !== cadastroForm.confirmarSenha.trim()) {
      setErroAuth("A confirmação da senha não confere.");
      return;
    }
    if (!cadastroForm.fotoDocumento) {
      setErroAuth("Anexe ou tire a foto do seu RG ou CNH para validação.");
      return;
    }
    if (tipoContaAuth === "entregador") {
      if (!cadastroForm.chavePix.trim() || !cadastroForm.veiculo.trim()) {
        setErroAuth("Informe sua chave PIX e o modelo do veículo elétrico.");
        return;
      }
    }
    if (!cadastroForm.aceitouRegulamento) {
      setErroAuth("Você precisa ler e aceitar o Regulamento e Termo de Isenção.");
      return;
    }

    const cpfFormatado = formatarCpf(cpfDigitos);

    if (tipoContaAuth === "cliente") {
      const novoCliente = {
        id: `cli_${cpfDigitos}`,
        nome: nomeLimpo,
        rg: rgLimpo,
        cpf: cpfFormatado,
        whatsapp: whatsLimpo,
        senhaHash: senha,
        fotoDocumento: cadastroForm.fotoDocumento,
        verificado2FA: false,
        aceitouRegulamentoEm: Date.now(),
        cadastradoEm: Date.now()
      };

      const atualizados = [
        novoCliente,
        ...clientesCadastrados.filter((c) => c.id !== novoCliente.id)
      ];
      setClientesCadastrados(atualizados);
      localStorage.setItem("ee_clientes_v9", JSON.stringify(atualizados));
      if (db) {
        try {
          await setDoc(doc(db, "clientes", novoCliente.id), novoCliente);
        } catch (err) {}
      }

      setErroAuth("");
      iniciarVerificacao2FA({
        usuario: novoCliente,
        tipo: "cliente",
        origemAcao: "cadastro"
      });
    } else {
      const potencia = Number(cadastroForm.potenciaW) || 350;
      const vel = Number(cadastroForm.velMax) || 32;
      const dentroContran = potencia <= 1000 && vel <= 32;

      const novoEnt = {
        id: `ent_${cpfDigitos}_${Date.now()}`,
        nome: nomeLimpo,
        rg: rgLimpo,
        cpf: cpfFormatado,
        whatsapp: whatsLimpo,
        senhaHash: senha,
        fotoDocumento: cadastroForm.fotoDocumento,
        chavePix: cadastroForm.chavePix.trim(),
        veiculo: `${cadastroForm.veiculo.trim()} (${potencia}W • ${vel} km/h)`,
        categoria: cadastroForm.categoria,
        potenciaW: potencia,
        velMax: vel,
        status: dentroContran ? "PENDENTE" : "BLOQUEADO",
        creditos: 0,
        passeLivre: false,
        online: false,
        lat: null,
        lng: null,
        gpsAtualizadoEm: null,
        verificado2FA: false,
        aceitouRegulamentoEm: Date.now()
      };

      await salvarEntregador(novoEnt);
      setErroAuth("");
      iniciarVerificacao2FA({
        usuario: novoEnt,
        tipo: "entregador",
        origemAcao: "cadastro"
      });
    }
  };

  // Etapa 2: Validar código de 6 dígitos (2FA) e liberar entrada no aplicativo
  const handleConfirmar2FA = async (e) => {
    e.preventDefault();
    if (!desafio2FA) return;

    if (Date.now() > desafio2FA.expiraEm) {
      setErro2FA("Código expirado. Toque em Reenviar Código 2FA.");
      return;
    }

    if (codigo2FADigitado.trim() !== desafio2FA.codigo) {
      setErro2FA("Código de 6 dígitos incorreto. Confira o código exibido/enviado.");
      return;
    }

    const usuarioValidado = {
      ...desafio2FA.usuario,
      verificado2FA: true,
      ultimoLogin2FA: Date.now()
    };

    if (desafio2FA.tipo === "cliente") {
      const atualizados = [
        usuarioValidado,
        ...clientesCadastrados.filter((c) => c.id !== usuarioValidado.id)
      ];
      setClientesCadastrados(atualizados);
      localStorage.setItem("ee_clientes_v9", JSON.stringify(atualizados));
      if (db) {
        try {
          await setDoc(doc(db, "clientes", usuarioValidado.id), usuarioValidado, {
            merge: true
          });
        } catch (err) {}
      }
      setAbaAtiva("cliente");
    } else {
      await salvarEntregador(usuarioValidado);
      setAbaAtiva("entregador");
    }

    const novaSessao = {
      id: usuarioValidado.id,
      tipo: desafio2FA.tipo,
      nome: usuarioValidado.nome,
      cpf: usuarioValidado.cpf,
      autenticadoEm: Date.now()
    };
    setSessaoUsuario(novaSessao);
    localStorage.setItem("ee_sessao_autenticada_v9", JSON.stringify(novaSessao));
    setDesafio2FA(null);
    setCodigo2FADigitado("");
    setErro2FA("");
  };

  const handleEnviarCodigo2FAWhatsapp = () => {
    if (!desafio2FA) return;
    const fone = limparDocumento(desafio2FA.usuario.whatsapp);
    if (!fone) return;
    const numero = fone.startsWith("55") ? fone : `55${fone}`;
    const msg = encodeURIComponent(
      `Entrega Elétrica Muriaé - Seu código de verificação em 2 etapas (2FA) é: ${desafio2FA.codigo}`
    );
    window.open(`https://wa.me/${numero}?text=${msg}`, "_blank");
  };

  const handleSairDaConta = () => {
    setSessaoUsuario(null);
    localStorage.removeItem("ee_sessao_autenticada_v9");
    setAdminDesbloqueado(false);
    setModoAuth("login");
    setLoginSenha("");
    setErroAuth("");
  };

  // Capturar GPS atual do cliente para coleta exata
  const handleUsarMeuGpsColeta = () => {
    if (!("geolocation" in navigator)) {
      alert("Seu navegador ou aparelho não suporta GPS.");
      return;
    }
    setBuscandoGpsCliente(true);
    navigator.geolocation.getCurrentPosition(
      (pos) => {
        const lat = Number(pos.coords.latitude.toFixed(6));
        const lng = Number(pos.coords.longitude.toFixed(6));
        setColetaCoords({ lat, lng });
        setBuscandoGpsCliente(false);
        if (!enderecoColeta.trim()) {
          setEnderecoColeta(`Localização GPS exata (${lat}, ${lng})`);
        }
      },
      () => {
        setBuscandoGpsCliente(false);
        alert("Não foi possível obter o GPS. Verifique se a localização do celular está ligada.");
      },
      { enableHighAccuracy: true, timeout: 12000 }
    );
  };

  // Abrir rota guiada no Google Maps
  const abrirRotaGoogleMaps = ({ lat, lng, textoBusca }) => {
    const destino =
      lat && lng
        ? `${lat},${lng}`
        : encodeURIComponent(`${textoBusca}, Muriaé - MG`);
    window.open(
      `https://www.google.com/maps/dir/?api=1&destination=${destino}&travelmode=bicycling`,
      "_blank"
    );
  };

  // Abrir ponto exato no Google Maps
  const abrirPontoNoMapa = (lat, lng, nome) => {
    if (!lat || !lng) {
      alert(`Ainda não há sinal GPS gravado para ${nome}.`);
      return;
    }
    window.open(`https://www.google.com/maps/search/?api=1&query=${lat},${lng}`, "_blank");
  };

  // Gatilho secreto de 5 toques no logotipo
  const handleToqueSecreto = () => {
    const agora = Date.now();
    const recentes = cliquesSecretosRef.current.filter((t) => agora - t < 3000);
    recentes.push(agora);
    cliquesSecretosRef.current = recentes;

    if (recentes.length >= 5) {
      cliquesSecretosRef.current = [];
      if (adminDesbloqueado) {
        setAbaAtiva("admin");
      } else {
        setSenhaDigitada("");
        setErroSenha("");
        setModalSenhaAberto(true);
      }
    }
  };

  const handleConfirmarSenhaAdmin = (e) => {
    e.preventDefault();
    if (senhaDigitada.trim() === ADMIN_PIN) {
      setAdminDesbloqueado(true);
      setModalSenhaAberto(false);
      setAbaAtiva("admin");
      setErroSenha("");
    } else {
      setErroSenha("Senha incorreta.");
    }
  };

  const handleTrancarAdmin = () => {
    setAdminDesbloqueado(false);
    setAbaAtiva(sessaoUsuario?.tipo === "entregador" ? "entregador" : "cliente");
  };

  // Cálculo de distância real
  const calcularCorrida = () => {
    const b1 = BAIRROS_MURIAE.find((b) => b.nome === coletaBairro) || BAIRROS_MURIAE[0];
    const b2 = BAIRROS_MURIAE.find((b) => b.nome === entregaBairro) || BAIRROS_MURIAE[1];

    const origemLat = coletaCoords ? coletaCoords.lat : b1.lat;
    const origemLng = coletaCoords ? coletaCoords.lng : b1.lng;

    const distancia =
      !coletaCoords && coletaBairro === entregaBairro
        ? 1.2
        : calcularDistanciaKm(origemLat, origemLng, b2.lat, b2.lng);

    const valorBase = 6.0;
    const valorTotal = Number((valorBase + distancia * 1.4).toFixed(2));
    const tempoMin = Math.max(6, Math.round(distancia * 3.2));
    return { distancia, valorTotal, tempoMin };
  };

  const { distancia, valorTotal, tempoMin } = calcularCorrida();

  // Salvar pedido (Firestore + Local)
  const salvarPedido = async (pedido) => {
    const atualizados = [pedido, ...pedidos.filter((p) => p.id !== pedido.id)];
    setPedidos(atualizados);
    localStorage.setItem("ee_pedidos_v9", JSON.stringify(atualizados));
    if (db) {
      try {
        await setDoc(doc(db, "pedidos", pedido.id), pedido);
      } catch (e) {
        console.error(e);
      }
    }
  };

  // Atualizar entregador (Firestore + Local)
  const salvarEntregador = async (ent) => {
    const atualizados = [...entregadores.filter((e) => e.id !== ent.id), ent];
    setEntregadores(atualizados);
    localStorage.setItem("ee_entregadores_v9", JSON.stringify(atualizados));
    if (db) {
      try {
        await setDoc(doc(db, "entregadores", ent.id), ent);
      } catch (e) {
        console.error(e);
      }
    }
  };

  // Salvar configurações do Admin
  const handleSalvarConfigAdmin = async (e) => {
    e.preventDefault();
    const valorTaxa = Math.max(0, Math.min(50, Number(taxaPlataforma) || 0));
    setTaxaPlataforma(valorTaxa);
    localStorage.setItem("ee_admin_pix_chave", adminPixChave.trim());
    localStorage.setItem("ee_admin_pix_nome", adminPixNome.trim());
    localStorage.setItem("ee_admin_whatsapp", adminWhatsapp.trim());

    if (db) {
      try {
        await setDoc(
          doc(db, "config", "geral"),
          {
            taxaPlataforma: valorTaxa,
            adminPixChave: adminPixChave.trim(),
            adminPixNome: adminPixNome.trim() || "ADMINISTRADOR",
            adminWhatsapp: adminWhatsapp.trim()
          },
          { merge: true }
        );
      } catch (err) {}
    }
    setConfigSalvaAviso(true);
    setTimeout(() => setConfigSalvaAviso(false), 2500);
  };

  // Abrir modal de compra de créditos do entregador
  const handleAbrirComprarCreditos = (valorInicial = 30) => {
    if (!entregadorAtual) return;
    const codigoUnico = `EE${String(Date.now()).slice(-6)}`;
    setValorRecargaEscolhido(valorInicial);
    setCodigoRecargaAtual(codigoUnico);
    setComprovanteColado("");
    setErroConfirmacaoPix("");
    setSucessoConfirmacaoPix("");
    setModalComprarCreditoAberto(true);
  };

  // Confirmação automática do PIX de compra de créditos
  const handleConfirmarPagamentoCreditoAutomatico = async (e) => {
    e.preventDefault();
    if (!entregadorAtual) return;
    if (!adminPixChave.trim()) {
      setErroConfirmacaoPix(
        "A chave PIX do administrador ainda não foi cadastrada no Painel Admin."
      );
      return;
    }

    const analise = validarComprovanteOuPayloadPix(
      comprovanteColado,
      valorRecargaEscolhido,
      adminPixChave
    );

    if (!analise.ok) {
      setErroConfirmacaoPix(analise.motivo);
      return;
    }

    const assinatura = comprovanteColado.trim().slice(0, 120);
    const jaUsado = recargasCreditos.some((r) => r.assinatura === assinatura);
    if (jaUsado) {
      setErroConfirmacaoPix("Este comprovante já foi utilizado anteriormente.");
      return;
    }

    const novoSaldo = Number(
      ((entregadorAtual.creditos || 0) + Number(valorRecargaEscolhido)).toFixed(2)
    );

    const registroRecarga = {
      id: `rec_${Date.now()}`,
      codigo: codigoRecargaAtual,
      entregadorId: entregadorAtual.id,
      entregadorNome: entregadorAtual.nome,
      valor: Number(valorRecargaEscolhido),
      origem: analise.origem,
      assinatura,
      criadoEm: Date.now()
    };

    const listaRecargasAtualizada = [registroRecarga, ...recargasCreditos];
    setRecargasCreditos(listaRecargasAtualizada);
    localStorage.setItem("ee_recargas_v9", JSON.stringify(listaRecargasAtualizada));

    if (db) {
      try {
        await setDoc(doc(db, "recargas", registroRecarga.id), registroRecarga);
      } catch (err) {}
    }

    await salvarEntregador({
      ...entregadorAtual,
      creditos: novoSaldo
    });

    setErroConfirmacaoPix("");
    setSucessoConfirmacaoPix(
      `✓ Pagamento validado! R$ ${Number(valorRecargaEscolhido).toFixed(
        2
      )} liberados automaticamente no seu saldo.`
    );
  };

  // Cliente solicita nova entrega
  const handleCriarPedido = async (e) => {
    e.preventDefault();
    if (!perfilCliente) return;
    if (!enderecoColeta.trim() || !enderecoEntrega.trim() || !descricaoPacote.trim()) {
      return;
    }

    const codigoConfirmacao = String(Math.floor(1000 + Math.random() * 9000));
    const novoPedido = {
      id: `ped_${Date.now()}`,
      clienteId: perfilCliente.id,
      clienteNome: perfilCliente.nome,
      clienteRg: perfilCliente.rg,
      clienteCpf: perfilCliente.cpf,
      clienteWhatsapp: perfilCliente.whatsapp || "",
      codigoConfirmacao,
      coletaBairro,
      coletaCoords: coletaCoords || null,
      enderecoColeta: enderecoColeta.trim(),
      entregaBairro,
      enderecoEntrega: enderecoEntrega.trim(),
      descricao: descricaoPacote.trim(),
      distanciaKm: distancia,
      tempoMin,
      valor: valorTotal,
      taxaPlataformaPct: taxaPlataforma,
      valorTaxa: Number(((valorTotal * taxaPlataforma) / 100).toFixed(2)),
      metodoPagamento,
      pagamentoConfirmado: false,
      status: "aguardando",
      entregadorId: null,
      entregadorNome: null,
      entregadorVeiculo: null,
      entregadorPix: null,
      entregadorWhatsapp: null,
      recusasRegistros: [],
      criadoEm: Date.now()
    };

    await salvarPedido(novoPedido);
    setPedidoAtivoId(novoPedido.id);
    localStorage.setItem("ee_meu_pedido_v9", novoPedido.id);
    setDescricaoPacote("");
  };

  // Cliente cancela o próprio pedido
  const handleCancelarPedidoCliente = async (pedido) => {
    if (!pedido) return;
    const cancelado = {
      ...pedido,
      status: "cancelado",
      canceladoPor: "cliente",
      canceladoEm: Date.now()
    };
    await salvarPedido(cancelado);
    setPedidoAtivoId("");
    localStorage.removeItem("ee_meu_pedido_v9");
  };

  const handleAlternarOnline = async () => {
    if (!entregadorAtual) return;
    if (entregadorAtual.status !== "APROVADO") {
      alert("Seu cadastro precisa estar APROVADO pelo administrador para ficar online.");
      return;
    }
    const proximoEstado = !entregadorAtual.online;
    if (proximoEstado) {
      await solicitarPermissaoNotificacaoNativa();
    }
    await salvarEntregador({
      ...entregadorAtual,
      online: proximoEstado
    });
  };

  // Entregador recusa chamado disponível -> avisa o cliente na hora e mantém busca ativa por outros entregadores
  const handleRecusarCorrida = async (pedido) => {
    if (!entregadorAtual || !pedido) return;
    const pedidoId = pedido.id;

    const atual = recusasPorEntregador[entregadorAtual.id] || [];
    if (!atual.includes(pedidoId)) {
      const atualizado = {
        ...recusasPorEntregador,
        [entregadorAtual.id]: [...atual, pedidoId]
      };
      setRecusasPorEntregador(atualizado);
      localStorage.setItem("ee_recusas_v9", JSON.stringify(atualizado));
    }

    const historicoAtual = Array.isArray(pedido.recusasRegistros)
      ? pedido.recusasRegistros
      : [];
    const jaRegistrado = historicoAtual.some(
      (r) => r.entregadorId === entregadorAtual.id
    );

    if (!jaRegistrado) {
      const novoRegistro = {
        entregadorId: entregadorAtual.id,
        entregadorNome: entregadorAtual.nome,
        recusadoEm: Date.now()
      };
      const recusasAtualizadas = [...historicoAtual, novoRegistro];

      await salvarPedido({
        ...pedido,
        status: "aguardando",
        entregadorId: null,
        entregadorNome: null,
        entregadorVeiculo: null,
        entregadorPix: null,
        entregadorWhatsapp: null,
        recusasRegistros: recusasAtualizadas,
        ultimaRecusaPor: entregadorAtual.nome,
        ultimaRecusaEm: Date.now()
      });
    }
  };

  const [aceitandoPedidoId, setAceitandoPedidoId] = useState("");
  const [codigoEntregaDigitado, setCodigoEntregaDigitado] = useState("");

  // Entregador aceita corrida com trava atômica (runTransaction) para suportar 30+ entregadores sem duplicidade
  const handleAceitarCorrida = async (pedido) => {
    if (!entregadorAtual || aceitandoPedidoId) return;
    if (entregadorAtual.status !== "APROVADO") {
      alert("Cadastro aguardando homologação CONTRAN 996/2023.");
      return;
    }
    if (!entregadorAtual.online) {
      alert("Ative o botão ● ONLINE antes de aceitar corridas.");
      return;
    }
    if (corridaAtivaEntregador) {
      alert("Você já possui uma corrida em andamento. Finalize-a antes de aceitar outra.");
      return;
    }

    const taxaCorrida = Number(((pedido.valor * taxaPlataforma) / 100).toFixed(2));

    if (!entregadorAtual.passeLivre && entregadorAtual.creditos < taxaCorrida) {
      alert(
        `Saldo insuficiente (R$ ${entregadorAtual.creditos.toFixed(
          2
        )}). Toque em "Comprar Créditos PIX" para recarregar e liberar corridas.`
      );
      return;
    }

    setAceitandoPedidoId(pedido.id);
    try {
      if (db) {
        const pedidoRef = doc(db, "pedidos", pedido.id);
        const entregadorRef = doc(db, "entregadores", entregadorAtual.id);

        await runTransaction(db, async (transaction) => {
          const pedSnap = await transaction.get(pedidoRef);
          const entSnap = await transaction.get(entregadorRef);

          if (!pedSnap.exists()) {
            throw new Error("Este chamado não está mais disponível.");
          }
          const pedAtual = pedSnap.data();
          if (pedAtual.status !== "aguardando" || pedAtual.entregadorId) {
            throw new Error("Este chamado acabou de ser aceito por outro entregador!");
          }

          const entAtual = entSnap.exists() ? entSnap.data() : entregadorAtual;
          const saldoAtual = Number(entAtual.creditos || 0);
          if (!entAtual.passeLivre && saldoAtual < taxaCorrida) {
            throw new Error("Saldo de créditos insuficiente para aceitar esta corrida.");
          }

          const novoSaldo = entAtual.passeLivre
            ? saldoAtual
            : Number((saldoAtual - taxaCorrida).toFixed(2));

          transaction.update(entregadorRef, { creditos: novoSaldo });
          transaction.update(pedidoRef, {
            status: "coletando",
            entregadorId: entregadorAtual.id,
            entregadorNome: entregadorAtual.nome,
            entregadorVeiculo: entregadorAtual.veiculo,
            entregadorPix: entregadorAtual.chavePix,
            entregadorWhatsapp: entregadorAtual.whatsapp,
            valorTaxa: taxaCorrida,
            aceitoEm: Date.now()
          });
        });
      } else {
        const novoSaldo = entregadorAtual.passeLivre
          ? entregadorAtual.creditos
          : Number((entregadorAtual.creditos - taxaCorrida).toFixed(2));
        await salvarEntregador({ ...entregadorAtual, creditos: novoSaldo });
        await salvarPedido({
          ...pedido,
          status: "coletando",
          entregadorId: entregadorAtual.id,
          entregadorNome: entregadorAtual.nome,
          entregadorVeiculo: entregadorAtual.veiculo,
          entregadorPix: entregadorAtual.chavePix,
          entregadorWhatsapp: entregadorAtual.whatsapp,
          valorTaxa: taxaCorrida,
          aceitoEm: Date.now()
        });
      }
      setCodigoEntregaDigitado("");
    } catch (err) {
      alert(err?.message || "Não foi possível aceitar este chamado.");
    } finally {
      setAceitandoPedidoId("");
    }
  };

  const handleAvancarStatusPedido = async (pedido, novoStatus) => {
    await salvarPedido({
      ...pedido,
      status: novoStatus
    });
  };

  const copiarPix = (texto, tipo) => {
    if (!texto) return;
    navigator.clipboard?.writeText(texto);
    setTipoCopiado(tipo);
    setTimeout(() => setTipoCopiado(""), 2500);
  };

  const abrirWhatsappEntregador = (pedido) => {
    const fone = String(pedido.entregadorWhatsapp || "").replace(/\D/g, "");
    if (!fone) return;
    const numeroCompleto = fone.startsWith("55") ? fone : `55${fone}`;
    const msg = encodeURIComponent(
      `Olá ${pedido.entregadorNome}! Segue o comprovante do pagamento direto de R$ ${pedido.valor.toFixed(
        2
      )} referente à entrega (${pedido.coletaBairro} → ${pedido.entregaBairro}) pelo app Entrega Elétrica.`
    );
    window.open(`https://wa.me/${numeroCompleto}?text=${msg}`, "_blank");
  };

  // Métricas do Painel Admin
  const pedidosConcluidos = pedidos.filter((p) => p.status === "concluida");
  const pedidosAtivos = pedidos.filter((p) =>
    ["aguardando", "coletando", "em_rota"].includes(p.status)
  );
  const faturamentoBruto = pedidosConcluidos.reduce((acc, p) => acc + (p.valor || 0), 0);
  const comissaoTotal = pedidosConcluidos.reduce(
    (acc, p) => acc + (p.valorTaxa || (p.valor * taxaPlataforma) / 100),
    0
  );
  const entregadoresOnlineList = entregadores.filter(
    (e) => e.online && e.status === "APROVADO"
  );

  const pedidoClienteAtual = pedidos.find((p) => p.id === pedidoAtivoId);
  const entregadorDoPedidoCliente = entregadores.find(
    (e) => e.id === pedidoClienteAtual?.entregadorId
  );
  const corridaAtivaEntregador = pedidos.find(
    (p) =>
      p.entregadorId === entregadorAtual?.id &&
      ["coletando", "em_rota"].includes(p.status)
  );

  const recusadosAtual = entregadorAtual
    ? recusasPorEntregador[entregadorAtual.id] || []
    : [];
  const pedidosDisponiveis = pedidos
    .filter((p) => {
      if (p.status !== "aguardando") return false;
      if (recusadosAtual.includes(p.id)) return false;
      if (
        entregadorAtual &&
        Array.isArray(p.recusasRegistros) &&
        p.recusasRegistros.some((r) => r.entregadorId === entregadorAtual.id)
      ) {
        return false;
      }
      return true;
    })
    .sort((a, b) => {
      if (!entregadorAtual?.lat || !entregadorAtual?.lng) return 0;
      const bA = BAIRROS_MURIAE.find((x) => x.nome === a.coletaBairro) || BAIRROS_MURIAE[0];
      const bB = BAIRROS_MURIAE.find((x) => x.nome === b.coletaBairro) || BAIRROS_MURIAE[0];
      const latA = a.coletaCoords?.lat || bA.lat;
      const lngA = a.coletaCoords?.lng || bA.lng;
      const latB = b.coletaCoords?.lat || bB.lat;
      const lngB = b.coletaCoords?.lng || bB.lng;
      const distA = calcularDistanciaKm(entregadorAtual.lat, entregadorAtual.lng, latA, lngA);
      const distB = calcularDistanciaKm(entregadorAtual.lat, entregadorAtual.lng, latB, lngB);
      return distA - distB;
    });

  const pixCopiaEColaRecargaAdmin = adminPixChave.trim()
    ? gerarPixCopiaECola({
        chave: adminPixChave.trim(),
        nomeRecebedor: adminPixNome || "ADMINISTRADOR",
        valor: valorRecargaEscolhido,
        txid: codigoRecargaAtual || "CREDITOEE"
      })
    : "";

  return (
    <div className="min-h-screen bg-[#070d14] text-slate-100 flex flex-col font-sans pb-24">
      {/* Cabeçalho Superior */}
      <header className="bg-[#0b1420] border-b border-slate-800/80 px-4 py-3 flex items-center justify-between sticky top-0 z-30">
        <div
          onClick={handleToqueSecreto}
          className="flex items-center gap-3 select-none cursor-pointer"
        >
          <div className="w-10 h-10 rounded-full bg-emerald-400 text-slate-950 flex items-center justify-center shadow-lg shadow-emerald-500/20">
            <Zap className="w-6 h-6 fill-current" />
          </div>
          <div>
            <div className="flex items-center gap-2">
              <h1 className="font-bold text-base tracking-tight text-white">
                Entrega Elétrica
              </h1>
              <span className="text-[10px] font-semibold px-2 py-0.5 rounded-full bg-emerald-500/15 text-emerald-400 border border-emerald-500/30">
                CONTRAN 996
              </span>
            </div>
            <div className="flex items-center gap-1.5 text-xs text-slate-400 mt-0.5">
              <MapPin className="w-3.5 h-3.5 text-emerald-400" />
              <span>Muriaé - MG</span>
              <span className="text-slate-600">•</span>
              {nuvemAtiva ? (
                <span className="text-sky-400 font-medium flex items-center gap-1">
                  <span className="w-1.5 h-1.5 rounded-full bg-sky-400 animate-pulse" />
                  Nuvem Ativa
                </span>
              ) : (
                <span className="text-amber-400 font-medium">Modo Local</span>
              )}
            </div>
          </div>
        </div>

        <div className="flex items-center gap-1.5">
          <button
            onClick={() => setModalRegulamentoAberto(true)}
            className="px-2.5 py-1.5 rounded-xl bg-slate-800/90 hover:bg-slate-700 border border-slate-700 text-slate-200 text-[11px] font-semibold flex items-center gap-1"
            title="Ler Regulamento e Isenção"
          >
            <Scale className="w-3.5 h-3.5 text-emerald-400" />
            Regulamento
          </button>

          {sessaoUsuario && (
            <button
              onClick={handleSairDaConta}
              className="px-2.5 py-1.5 rounded-xl bg-rose-950/70 hover:bg-rose-900 border border-rose-800/60 text-rose-300 text-[11px] font-bold flex items-center gap-1"
              title="Sair da conta"
            >
              <LogOut className="w-3.5 h-3.5" />
              Sair
            </button>
          )}
        </div>
      </header>

      {/* Conteúdo Principal */}
      <main className="flex-1 max-w-xl w-full mx-auto p-4 space-y-4">
        {/* ================= PORTÃO DE SEGURANÇA (SENHA + 2FA) ================= */}
        {!sessaoUsuario && !adminDesbloqueado ? (
          <div className="space-y-4">
            {/* Banner de Segurança */}
            <div className="bg-gradient-to-r from-emerald-950/60 to-sky-950/50 border border-emerald-500/30 rounded-2xl p-4 flex items-center gap-3">
              <div className="w-10 h-10 rounded-xl bg-emerald-500/20 text-emerald-400 flex items-center justify-center shrink-0">
                <ShieldAlert className="w-6 h-6" />
              </div>
              <div>
                <h2 className="font-bold text-sm text-white">
                  Acesso Protegido por Senha + 2 Etapas (2FA)
                </h2>
                <p className="text-[11px] text-slate-300 mt-0.5">
                  Para segurança de clientes e entregadores em Muriaé, o acesso exige
                  CPF, senha pessoal e código de validação de 6 dígitos.
                </p>
              </div>
            </div>

            {modoAuth === "2fa" && desafio2FA ? (
              /* ETAPA 2: VALIDAÇÃO EM DUAS ETAPAS (2FA) */
              <form
                onSubmit={handleConfirmar2FA}
                className="bg-[#0e1926] border-2 border-sky-500/50 rounded-2xl p-5 space-y-4 shadow-2xl"
              >
                <div className="flex items-center gap-2 text-sky-400">
                  <Smartphone className="w-5 h-5" />
                  <h3 className="font-bold text-base text-white">
                    Etapa 2 de 2 • Verificação 2FA
                  </h3>
                </div>

                <p className="text-xs text-slate-300 leading-relaxed">
                  Olá <strong>{desafio2FA.usuario.nome}</strong>! Confirme o código de
                  segurança de <strong>6 dígitos</strong> para validar sua identidade e
                  liberar o aplicativo:
                </p>

                {/* Cartão do Código 2FA Gerado */}
                <div className="bg-[#070d14] border border-emerald-500/40 rounded-xl p-3.5 text-center space-y-1.5">
                  <span className="text-[10px] uppercase tracking-widest text-slate-400 block">
                    Seu Código de Segurança 2FA
                  </span>
                  <div className="text-2xl font-mono font-extrabold tracking-[0.35em] text-emerald-400">
                    {desafio2FA.codigo}
                  </div>
                  {desafio2FA.usuario.whatsapp && (
                    <button
                      type="button"
                      onClick={handleEnviarCodigo2FAWhatsapp}
                      className="mt-1 inline-flex items-center gap-1 text-[11px] text-sky-400 hover:underline font-semibold"
                    >
                      <MessageCircle className="w-3.5 h-3.5" /> Receber também no WhatsApp (
                      {desafio2FA.usuario.whatsapp})
                    </button>
                  )}
                </div>

                <div>
                  <label className="block text-xs text-slate-300 mb-1">
                    Digite o código de 6 dígitos *
                  </label>
                  <input
                    type="text"
                    inputMode="numeric"
                    maxLength={6}
                    required
                    autoFocus
                    value={codigo2FADigitado}
                    onChange={(e) =>
                      setCodigo2FADigitado(e.target.value.replace(/\D/g, "").slice(0, 6))
                    }
                    placeholder="000000"
                    className="w-full bg-[#070d14] border border-slate-700 rounded-xl px-3 py-3 text-center text-xl font-mono tracking-[0.3em] text-white"
                  />
                </div>

                {erro2FA && (
                  <p className="text-xs text-rose-400 font-semibold text-center">
                    {erro2FA}
                  </p>
                )}

                <div className="grid grid-cols-2 gap-2">
                  <button
                    type="button"
                    onClick={() => {
                      setDesafio2FA(null);
                      setModoAuth("login");
                    }}
                    className="py-2.5 rounded-xl bg-slate-800 text-slate-300 text-xs font-bold"
                  >
                    Voltar
                  </button>
                  <button
                    type="button"
                    onClick={() =>
                      iniciarVerificacao2FA({
                        usuario: desafio2FA.usuario,
                        tipo: desafio2FA.tipo,
                        origemAcao: desafio2FA.origemAcao
                      })
                    }
                    className="py-2.5 rounded-xl bg-slate-800 hover:bg-slate-700 text-sky-300 text-xs font-bold"
                  >
                    Gerar Novo Código
                  </button>
                </div>

                <button
                  type="submit"
                  className="w-full py-3.5 rounded-xl bg-emerald-500 hover:bg-emerald-400 text-slate-950 font-extrabold text-sm"
                >
                  Validar 2FA e Entrar no Aplicativo
                </button>
              </form>
            ) : (
              /* ETAPA 1: LOGIN COM SENHA OU CADASTRO INICIAL */
              <div className="bg-[#0e1926] border border-slate-800 rounded-2xl p-4 space-y-4 shadow-xl"> 
                <button
  type="button"
  onClick={handleEntrarComGoogle}
  className="w-full py-3 px-4 rounded-xl bg-white hover:bg-slate-100 text-slate-900 font-bold text-xs flex items-center justify-center gap-2 shadow transition cursor-pointer mb-3"
>
  <span className="font-extrabold text-sm text-blue-600">G</span>
  <span>Entrar com Google</span>
</button>
                
                {/* Seletor Entrar vs Criar Cadastro */}
                <div className="grid grid-cols-2 gap-2 bg-[#070d14] p-1 rounded-xl border border-slate-800">
                  <button
                    type="button"
                    onClick={() => {
                      setModoAuth("login");
                      setErroAuth("");
                    }}
                    className={`py-2 rounded-lg text-xs font-extrabold transition ${
                      modoAuth === "login"
                        ? "bg-emerald-500 text-slate-950"
                        : "text-slate-400 hover:text-white"
                    }`}
                  >
                    Já tenho Conta (Entrar)
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setModoAuth("cadastro");
                      setErroAuth("");
                    }}
                    className={`py-2 rounded-lg text-xs font-extrabold transition ${
                      modoAuth === "cadastro"
                        ? "bg-emerald-500 text-slate-950"
                        : "text-slate-400 hover:text-white"
                    }`}
                  >
                    Criar Cadastro
                  </button>
                </div>

                {/* Seletor Perfil: Cliente vs Entregador */}
                <div>
                  <label className="block text-[11px] text-slate-400 mb-1.5">
                    Tipo de Perfil:
                  </label>
                  <div className="grid grid-cols-2 gap-2">
                    <button
                      type="button"
                      onClick={() => {
                        setTipoContaAuth("cliente");
                        setErroAuth("");
                      }}
                      className={`py-2.5 rounded-xl border text-xs font-bold flex items-center justify-center gap-1.5 ${
                        tipoContaAuth === "cliente"
                          ? "bg-sky-500/20 border-sky-500 text-sky-300"
                          : "bg-[#070d14] border-slate-800 text-slate-400"
                      }`}
                    >
                      <Package className="w-4 h-4" /> Sou Cliente
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        setTipoContaAuth("entregador");
                        setErroAuth("");
                      }}
                      className={`py-2.5 rounded-xl border text-xs font-bold flex items-center justify-center gap-1.5 ${
                        tipoContaAuth === "entregador"
                          ? "bg-emerald-500/20 border-emerald-500 text-emerald-300"
                          : "bg-[#070d14] border-slate-800 text-slate-400"
                      }`}
                    >
                      <Bike className="w-4 h-4" /> Sou Entregador
                    </button>
                  </div>
                </div>

                {modoAuth === "login" ? (
                  <form onSubmit={handleEtapa1Login} className="space-y-3">
                    <div>
                      <label className="block text-xs text-slate-300 mb-1">CPF *</label>
                      <input
                        type="text"
                        required
                        inputMode="numeric"
                        value={loginCpf}
                        onChange={(e) => setLoginCpf(formatarCpf(e.target.value))}
                        placeholder="000.000.000-00"
                        className="w-full bg-[#070d14] border border-slate-700 rounded-xl px-3 py-2.5 text-sm text-white"
                      />
                    </div>

                    <div>
                      <label className="block text-xs text-slate-300 mb-1">
                        Sua Senha *
                      </label>
                      <div className="relative">
                        <input
                          type={mostrarSenhaAuth ? "text" : "password"}
                          required
                          value={loginSenha}
                          onChange={(e) => setLoginSenha(e.target.value)}
                          placeholder="Digite sua senha"
                          className="w-full bg-[#070d14] border border-slate-700 rounded-xl px-3 py-2.5 pr-10 text-sm text-white"
                        />
                        <button
                          type="button"
                          onClick={() => setMostrarSenhaAuth(!mostrarSenhaAuth)}
                          className="absolute right-3 top-2.5 text-slate-400"
                        >
                          {mostrarSenhaAuth ? (
                            <EyeOff className="w-4 h-4" />
                          ) : (
                            <Eye className="w-4 h-4" />
                          )}
                        </button>
                      </div>
                    </div>

                    {erroAuth && (
                      <p className="text-xs text-rose-400 font-semibold">{erroAuth}</p>
                    )}

                    <button
                      type="submit"
                      className="w-full py-3.5 rounded-xl bg-emerald-500 hover:bg-emerald-400 text-slate-950 font-extrabold text-sm flex items-center justify-center gap-2"
                    >
                      <LogIn className="w-4 h-4" />
                      Continuar para Verificação 2FA
                    </button>
                  </form>
                ) : (
                  <form onSubmit={handleEtapa1Cadastro} className="space-y-3">
                    <div>
                      <label className="block text-xs text-slate-300 mb-1">
                        Nome e Sobrenome Completos *
                      </label>
                      <input
                        type="text"
                        required
                        value={cadastroForm.nome}
                        onChange={(e) =>
                          setCadastroForm({ ...cadastroForm, nome: e.target.value })
                        }
                        placeholder="Ex.: João Carlos da Silva"
                        className="w-full bg-[#070d14] border border-slate-700 rounded-xl px-3 py-2 text-sm text-white"
                      />
                    </div>

                    <div className="grid grid-cols-2 gap-2">
                      <div>
                        <label className="block text-xs text-slate-300 mb-1">RG *</label>
                        <input
                          type="text"
                          required
                          value={cadastroForm.rg}
                          onChange={(e) =>
                            setCadastroForm({ ...cadastroForm, rg: e.target.value })
                          }
                          placeholder="MG-14.892.310"
                          className="w-full bg-[#070d14] border border-slate-700 rounded-xl px-3 py-2 text-sm text-white"
                        />
                      </div>
                      <div>
                        <label className="block text-xs text-slate-300 mb-1">CPF *</label>
                        <input
                          type="text"
                          required
                          inputMode="numeric"
                          value={cadastroForm.cpf}
                          onChange={(e) =>
                            setCadastroForm({
                              ...cadastroForm,
                              cpf: formatarCpf(e.target.value)
                            })
                          }
                          placeholder="000.000.000-00"
                          className="w-full bg-[#070d14] border border-slate-700 rounded-xl px-3 py-2 text-sm text-white"
                        />
                      </div>
                    </div>

                    <div>
                      <label className="block text-xs text-slate-300 mb-1">
                        WhatsApp com DDD (para código 2FA) *
                      </label>
                      <input
                        type="text"
                        required
                        inputMode="numeric"
                        value={cadastroForm.whatsapp}
                        onChange={(e) =>
                          setCadastroForm({ ...cadastroForm, whatsapp: e.target.value })
                        }
                        placeholder="Ex.: 32999998888"
                        className="w-full bg-[#070d14] border border-slate-700 rounded-xl px-3 py-2 text-sm text-white"
                      />
                    </div>

                    <div className="grid grid-cols-2 gap-2">
                      <div>
                        <label className="block text-xs text-slate-300 mb-1">
                          Criar Senha (mín. 6) *
                        </label>
                        <input
                          type={mostrarSenhaAuth ? "text" : "password"}
                          required
                          value={cadastroForm.senha}
                          onChange={(e) =>
                            setCadastroForm({ ...cadastroForm, senha: e.target.value })
                          }
                          placeholder="••••••"
                          className="w-full bg-[#070d14] border border-slate-700 rounded-xl px-3 py-2 text-sm text-white"
                        />
                      </div>
                      <div>
                        <label className="block text-xs text-slate-300 mb-1">
                          Confirmar Senha *
                        </label>
                        <input
                          type={mostrarSenhaAuth ? "text" : "password"}
                          required
                          value={cadastroForm.confirmarSenha}
                          onChange={(e) =>
                            setCadastroForm({
                              ...cadastroForm,
                              confirmarSenha: e.target.value
                            })
                          }
                          placeholder="••••••"
                          className="w-full bg-[#070d14] border border-slate-700 rounded-xl px-3 py-2 text-sm text-white"
                        />
                      </div>
                    </div>

                    {tipoContaAuth === "entregador" && (
                      <>
                        <div className="grid grid-cols-2 gap-2">
                          <input
                            type="text"
                            required
                            placeholder="Sua Chave PIX *"
                            value={cadastroForm.chavePix}
                            onChange={(e) =>
                              setCadastroForm({
                                ...cadastroForm,
                                chavePix: e.target.value
                              })
                            }
                            className="w-full bg-[#070d14] border border-slate-700 rounded-xl px-3 py-2 text-sm text-white"
                          />
                          <input
                            type="text"
                            required
                            placeholder="Modelo Elétrico *"
                            value={cadastroForm.veiculo}
                            onChange={(e) =>
                              setCadastroForm({ ...cadastroForm, veiculo: e.target.value })
                            }
                            className="w-full bg-[#070d14] border border-slate-700 rounded-xl px-3 py-2 text-sm text-white"
                          />
                        </div>

                        <div className="grid grid-cols-3 gap-2">
                          <select
                            value={cadastroForm.categoria}
                            onChange={(e) =>
                              setCadastroForm({
                                ...cadastroForm,
                                categoria: e.target.value
                              })
                            }
                            className="bg-[#070d14] border border-slate-700 rounded-xl px-2 py-2 text-xs text-white"
                          >
                            <option value="Bicicleta Elétrica">E-Bike</option>
                            <option value="Autopropelido">Autopropelido</option>
                          </select>
                          <input
                            type="number"
                            placeholder="Watts (até 1000)"
                            value={cadastroForm.potenciaW}
                            onChange={(e) =>
                              setCadastroForm({
                                ...cadastroForm,
                                potenciaW: e.target.value
                              })
                            }
                            className="bg-[#070d14] border border-slate-700 rounded-xl px-2.5 py-2 text-xs text-white"
                          />
                          <input
                            type="number"
                            placeholder="Km/h (até 32)"
                            value={cadastroForm.velMax}
                            onChange={(e) =>
                              setCadastroForm({ ...cadastroForm, velMax: e.target.value })
                            }
                            className="bg-[#070d14] border border-slate-700 rounded-xl px-2.5 py-2 text-xs text-white"
                          />
                        </div>
                      </>
                    )}

                    {/* Upload da Foto do Documento */}
                    <div className="bg-[#070d14] border border-dashed border-slate-700 rounded-xl p-3 space-y-2">
                      <label className="block text-xs font-semibold text-slate-300">
                        Foto do Documento (RG ou CIN) *
                      </label>
                      <label className="w-full py-2 px-3 rounded-xl bg-slate-800 hover:bg-slate-700 text-sky-300 font-bold text-xs flex items-center justify-center gap-2 cursor-pointer">
                        <Camera className="w-4 h-4" />
                        {processandoFotoAuth
                          ? "Processando foto..."
                          : cadastroForm.fotoDocumento
                          ? "Trocar Foto do Documento"
                          : "Tirar Foto ou Escolher da Galeria"}
                        <input
                          type="file"
                          accept="image/*"
                          capture="environment"
                          onChange={handleFotoCadastroChange}
                          className="hidden"
                        />
                      </label>
                      {cadastroForm.fotoDocumento && (
                        <div className="pt-1 flex items-center gap-3">
                          <img
                            src={cadastroForm.fotoDocumento}
                            alt="Documento"
                            className="w-20 h-14 object-cover rounded-lg border border-emerald-500/40"
                          />
                          <span className="text-[11px] text-emerald-400 font-semibold">
                            ✓ Foto do documento anexada
                          </span>
                        </div>
                      )}
                    </div>

                    {/* Caixa de Aceite Obrigatório do Regulamento */}
                    <div className="bg-[#070d14] border border-slate-800 rounded-xl p-3">
                      <label className="flex items-start gap-2.5 cursor-pointer text-xs text-slate-300">
                        <input
                          type="checkbox"
                          checked={cadastroForm.aceitouRegulamento}
                          onChange={(e) =>
                            setCadastroForm({
                              ...cadastroForm,
                              aceitouRegulamento: e.target.checked
                            })
                          }
                          className="mt-0.5 accent-emerald-500 w-4 h-4 shrink-0"
                        />
                        <span>
                          Li e concordo com o{" "}
                          <button
                            type="button"
                            onClick={() => setModalRegulamentoAberto(true)}
                            className="text-emerald-400 underline font-bold"
                          >
                            Regulamento e Termo de Isenção
                          </button>
                          , isentando a plataforma de responsabilidade por acidentes de
                          trânsito, extravios ou ocorrências na via.
                        </span>
                      </label>
                    </div>

                    {erroAuth && (
                      <p className="text-xs text-rose-400 font-semibold">{erroAuth}</p>
                    )}

                    <button
                      type="submit"
                      className="w-full py-3.5 rounded-xl bg-emerald-500 hover:bg-emerald-400 text-slate-950 font-extrabold text-sm"
                    >
                      Cadastrar e Avançar para Código 2FA
                    </button>
                  </form>
                )}
              </div>
            )}
          </div>
        ) : (
          <>
            {/* ================= ABA CLIENTE (AUTENTICADO) ================= */}
            {abaAtiva === "cliente" && perfilCliente && (
              <>
                {pedidoClienteAtual &&
                !["concluida", "cancelado"].includes(pedidoClienteAtual.status) ? (
                  <div className="bg-[#0e1926] border border-emerald-500/40 rounded-2xl p-4 space-y-4 shadow-xl">
                    <div className="flex items-center justify-between">
                      <span className="text-xs font-bold uppercase tracking-wider px-2.5 py-1 rounded-full bg-emerald-500/20 text-emerald-400">
                        {pedidoClienteAtual.status === "aguardando" &&
                          "Procurando elétrico..."}
                        {pedidoClienteAtual.status === "coletando" &&
                          "Entregador a caminho da coleta"}
                        {pedidoClienteAtual.status === "em_rota" && "Em rota para entrega"}
                      </span>
                      <span className="text-lg font-extrabold text-white">
                        R$ {pedidoClienteAtual.valor.toFixed(2)}
                      </span>
                    </div>

                    <div className="bg-[#081019] rounded-xl p-3 space-y-2.5 text-sm border border-slate-800">
                      <div>
                        <div className="flex items-center gap-2 text-sky-400 font-bold text-xs uppercase">
                          <span className="w-2.5 h-2.5 rounded-full bg-sky-400" />
                          Endereço de Coleta ({pedidoClienteAtual.coletaBairro})
                        </div>
                        <p className="text-slate-200 text-xs mt-1 pl-4">
                          {pedidoClienteAtual.enderecoColeta}
                        </p>
                      </div>

                      <div className="pt-2 border-t border-slate-800/80">
                        <div className="flex items-center gap-2 text-amber-400 font-bold text-xs uppercase">
                          <span className="w-2.5 h-2.5 rounded-full bg-amber-400" />
                          Endereço de Entrega ({pedidoClienteAtual.entregaBairro})
                        </div>
                        <p className="text-slate-200 text-xs mt-1 pl-4">
                          {pedidoClienteAtual.enderecoEntrega}
                        </p>
                      </div>

                      <div className="pt-2 border-t border-slate-800/80 flex items-center justify-between gap-2">
                        <p className="text-xs text-slate-400">
                          <strong>Item:</strong> {pedidoClienteAtual.descricao}
                        </p>
                        {pedidoClienteAtual.codigoConfirmacao && (
                          <div className="bg-emerald-500/15 border border-emerald-500/40 rounded-lg px-2.5 py-1 text-right shrink-0">
                            <span className="text-[9px] uppercase text-emerald-300 block">
                              Código Entrega
                            </span>
                            <span className="font-mono font-extrabold text-sm text-emerald-400 tracking-widest">
                              {pedidoClienteAtual.codigoConfirmacao}
                            </span>
                          </div>
                        )}
                      </div>
                    </div>

                    {pedidoClienteAtual.entregadorNome ? (
                      <div className="bg-emerald-950/30 border border-emerald-500/30 rounded-xl p-3.5 space-y-3">
                        <div className="flex items-center justify-between">
                          <div>
                            <p className="text-xs text-emerald-400 font-semibold">
                              Entregador Designado
                            </p>
                            <p className="font-bold text-white text-base">
                              {pedidoClienteAtual.entregadorNome}
                            </p>
                            <p className="text-xs text-slate-300">
                              {pedidoClienteAtual.entregadorVeiculo}
                            </p>
                          </div>
                          <Bike className="w-8 h-8 text-emerald-400" />
                        </div>
                        <PedidoChat
  db={db}
  pedidoId={pedidoClienteAtual?.id}
  currentUserId={sessaoUsuario?.uid || sessaoUsuario?.id}
  senderRole="cliente"
  pedidoStatus={pedidoClienteAtual?.status}
/>
                        
                        {entregadorDoPedidoCliente?.lat &&
                          entregadorDoPedidoCliente?.lng && (
                            <button
                              onClick={() =>
                                abrirPontoNoMapa(
                                  entregadorDoPedidoCliente.lat,
                                  entregadorDoPedidoCliente.lng,
                                  pedidoClienteAtual.entregadorNome
                                )
                              }
                              className="w-full py-2 rounded-lg bg-sky-500/20 hover:bg-sky-500/30 border border-sky-500/40 text-sky-300 font-bold text-xs flex items-center justify-center gap-1.5"
                            >
                              <Navigation className="w-3.5 h-3.5" />
                              Ver Localização GPS do Entregador no Mapa
                            </button>
                          )}

                        {/* Bloco de Pagamento Direto ao Entregador */}
                        {pedidoClienteAtual.entregadorPix && (
                          <div className="bg-[#070d14] rounded-xl p-3 border border-slate-700 space-y-2.5">
                            <div className="flex items-center justify-between">
                              <span className="text-xs font-bold text-emerald-400">
                                Pagamento Direto ao Entregador
                              </span>
                              <span className="text-xs font-extrabold text-white">
                                R$ {pedidoClienteAtual.valor.toFixed(2)}
                              </span>
                            </div>

                            <p className="text-[11px] text-slate-400">
                              Chave PIX:{" "}
                              <span className="font-mono text-slate-200">
                                {pedidoClienteAtual.entregadorPix}
                              </span>
                            </p>

                            <button
                              onClick={() =>
                                copiarPix(
                                  gerarPixCopiaECola({
                                    chave: pedidoClienteAtual.entregadorPix,
                                    nomeRecebedor: pedidoClienteAtual.entregadorNome,
                                    valor: pedidoClienteAtual.valor
                                  }),
                                  "brcode"
                                )
                              }
                              className="w-full py-2.5 rounded-lg bg-emerald-500 hover:bg-emerald-400 text-slate-950 font-extrabold text-xs flex items-center justify-center gap-1.5"
                            >
                              {tipoCopiado === "brcode" ? (
                                <>
                                  <Check className="w-4 h-4" /> PIX Copia e Cola Copiado!
                                </>
                              ) : (
                                <>
                                  <Copy className="w-4 h-4" /> Copiar PIX Copia e Cola (R${" "}
                                  {pedidoClienteAtual.valor.toFixed(2)})
                                </>
                              )}
                            </button>

                            <div className="grid grid-cols-2 gap-2">
                              <button
                                onClick={() =>
                                  copiarPix(pedidoClienteAtual.entregadorPix, "chave")
                                }
                                className="py-2 rounded-lg bg-slate-800 hover:bg-slate-700 text-slate-200 font-semibold text-[11px] flex items-center justify-center gap-1"
                              >
                                {tipoCopiado === "chave" ? (
                                  <>
                                    <Check className="w-3.5 h-3.5 text-emerald-400" /> Chave
                                    Copiada
                                  </>
                                ) : (
                                  <>
                                    <Copy className="w-3.5 h-3.5" /> Só a Chave PIX
                                  </>
                                )}
                              </button>

                              <button
                                onClick={() => abrirWhatsappEntregador(pedidoClienteAtual)}
                                className="py-2 rounded-lg bg-sky-500/20 hover:bg-sky-500/30 border border-sky-500/40 text-sky-300 font-semibold text-[11px] flex items-center justify-center gap-1"
                              >
                                <MessageCircle className="w-3.5 h-3.5" /> Comprovante Zap
                              </button>
                            </div>

                            {!pedidoClienteAtual.pagamentoConfirmado ? (
                              <button
                                onClick={() =>
                                  salvarPedido({
                                    ...pedidoClienteAtual,
                                    pagamentoConfirmado: true
                                  })
                                }
                                className="w-full py-2 rounded-lg border border-emerald-500/40 text-emerald-300 hover:bg-emerald-500/10 font-bold text-xs"
                              >
                                ✓ Avisar que já fiz o PIX direto
                              </button>
                            ) : (
                              <div className="text-center text-xs font-bold text-emerald-400 py-1">
                                ✓ Pagamento direto sinalizado ao entregador
                              </div>
                            )}
                          </div>
                        )}
                      </div>
                    ) : (
                      <div className="space-y-2.5">
                        {Array.isArray(pedidoClienteAtual.recusasRegistros) &&
                          pedidoClienteAtual.recusasRegistros.length > 0 && (
                            <div className="bg-amber-500/15 border border-amber-500/40 rounded-xl p-3 text-xs text-amber-200 space-y-1">
                              <p className="font-bold text-amber-300">
                                ⚠️ O entregador{" "}
                                {
                                  pedidoClienteAtual.recusasRegistros[
                                    pedidoClienteAtual.recusasRegistros.length - 1
                                  ].entregadorNome
                                }{" "}
                                recusou este chamado.
                              </p>
                              <p className="text-[11px] text-amber-100/90">
                                Não se preocupe: o sistema já repassou seu pedido e
                                continua procurando automaticamente outros entregadores
                                elétricos online em Muriaé (
                                {pedidoClienteAtual.recusasRegistros.length} recusa
                                {pedidoClienteAtual.recusasRegistros.length > 1 ? "s" : ""}
                                ).
                              </p>
                            </div>
                          )}

                        <div className="flex items-center gap-3 text-xs text-slate-400 bg-[#081019] p-3 rounded-xl">
                          <Clock className="w-5 h-5 text-amber-400 animate-spin shrink-0" />
                          <span>
                            {Array.isArray(pedidoClienteAtual.recusasRegistros) &&
                            pedidoClienteAtual.recusasRegistros.length > 0
                              ? "Buscando automaticamente o próximo entregador disponível em Muriaé..."
                              : "Chamando entregadores elétricos online em Muriaé..."}
                          </span>
                        </div>
                      </div>
                    )}

                    <div className="flex gap-2">
                      <button
                        onClick={() =>
                          handleAvancarStatusPedido(pedidoClienteAtual, "concluida")
                        }
                        className="flex-1 py-2.5 rounded-xl bg-emerald-500 hover:bg-emerald-400 text-slate-950 font-bold text-sm"
                      >
                        Confirmar Recebimento
                      </button>

                      {pedidoClienteAtual.status !== "em_rota" && (
                        <button
                          onClick={() => handleCancelarPedidoCliente(pedidoClienteAtual)}
                          className="px-3.5 py-2.5 rounded-xl bg-rose-950/70 hover:bg-rose-900 border border-rose-800/60 text-rose-300 text-xs font-bold flex items-center gap-1"
                        >
                          <XCircle className="w-4 h-4" /> Cancelar Pedido
                        </button>
                      )}
                    </div>
                  </div>
                ) : (
                  <div className="space-y-3">
                    {/* Identificação do Cliente Autenticado */}
                    <div className="bg-[#0b1521] border border-slate-800 rounded-xl px-3.5 py-2 flex items-center justify-between text-xs">
                      <div>
                        <span className="text-slate-400">Cliente: </span>
                        <strong className="text-white">{perfilCliente.nome}</strong>
                        <span className="text-emerald-400 ml-2 font-semibold">
                          ✓ 2FA Ativo
                        </span>
                      </div>
                      <span className="text-slate-400">CPF {perfilCliente.cpf}</span>
                    </div>

                    <form
                      onSubmit={handleCriarPedido}
                      className="bg-[#0e1926] border border-slate-800 rounded-2xl p-4 space-y-4"
                    >
                      <div className="flex items-center justify-between">
                        <h2 className="font-bold text-base text-white flex items-center gap-2">
                          <Package className="w-5 h-5 text-emerald-400" />
                          Solicitar Entrega Rápida
                        </h2>
                        <span className="text-xs text-emerald-400 font-medium">
                          100% Elétrica • GPS Ativo
                        </span>
                      </div>

                      {/* Bloco Explícito de Coleta */}
                      <div className="bg-[#081019] border border-slate-800 rounded-xl p-3 space-y-2.5">
                        <div className="flex items-center justify-between">
                          <span className="text-xs font-bold text-sky-400 uppercase">
                            1. Coleta
                          </span>
                          <button
                            type="button"
                            onClick={handleUsarMeuGpsColeta}
                            disabled={buscandoGpsCliente}
                            className="px-2.5 py-1 rounded-lg bg-sky-500/20 hover:bg-sky-500/30 border border-sky-500/40 text-sky-300 font-bold text-[11px] flex items-center gap-1"
                          >
                            <Crosshair className="w-3 h-3" />
                            {buscandoGpsCliente ? "Buscando..." : "Usar meu GPS"}
                          </button>
                        </div>

                        <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
                          <div>
                            <label className="block text-[11px] text-slate-400 mb-1">
                              Bairro de Coleta
                            </label>
                            <select
                              value={coletaBairro}
                              onChange={(e) => {
                                setColetaBairro(e.target.value);
                                setColetaCoords(null);
                              }}
                              className="w-full bg-[#070d14] border border-slate-700 rounded-xl px-2.5 py-2 text-xs text-white"
                            >
                              {BAIRROS_MURIAE.map((b) => (
                                <option key={b.nome} value={b.nome}>
                                  {b.nome}
                                </option>
                              ))}
                            </select>
                          </div>

                          <div className="sm:col-span-2">
                            <label className="block text-[11px] text-slate-400 mb-1">
                              Endereço Completo de Coleta *
                            </label>
                            <input
                              type="text"
                              required
                              value={enderecoColeta}
                              onChange={(e) => setEnderecoColeta(e.target.value)}
                              placeholder="Ex.: Rua Cel. Marciano Rodrigues, 120 - Loja 2"
                              className="w-full bg-[#070d14] border border-slate-700 rounded-xl px-3 py-2 text-xs text-white placeholder-slate-500"
                            />
                          </div>
                        </div>
                      </div>

                      {/* Bloco Explícito de Entrega */}
                      <div className="bg-[#081019] border border-slate-800 rounded-xl p-3 space-y-2.5">
                        <span className="text-xs font-bold text-amber-400 uppercase block">
                          2. Entrega
                        </span>

                        <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
                          <div>
                            <label className="block text-[11px] text-slate-400 mb-1">
                              Bairro de Entrega
                            </label>
                            <select
                              value={entregaBairro}
                              onChange={(e) => setEntregaBairro(e.target.value)}
                              className="w-full bg-[#070d14] border border-slate-700 rounded-xl px-2.5 py-2 text-xs text-white"
                            >
                              {BAIRROS_MURIAE.map((b) => (
                                <option key={b.nome} value={b.nome}>
                                  {b.nome}
                                </option>
                              ))}
                            </select>
                          </div>

                          <div className="sm:col-span-2">
                            <label className="block text-[11px] text-slate-400 mb-1">
                              Endereço Completo de Entrega *
                            </label>
                            <input
                              type="text"
                              required
                              value={enderecoEntrega}
                              onChange={(e) => setEnderecoEntrega(e.target.value)}
                              placeholder="Ex.: Av. JK, 450 - Apt 202 / Referência"
                              className="w-full bg-[#070d14] border border-slate-700 rounded-xl px-3 py-2 text-xs text-white placeholder-slate-500"
                            />
                          </div>
                        </div>
                      </div>

                      <div>
                        <label className="block text-xs text-slate-400 mb-1">
                          O que será transportado? *
                        </label>
                        <input
                          type="text"
                          required
                          value={descricaoPacote}
                          onChange={(e) => setDescricaoPacote(e.target.value)}
                          placeholder="Ex.: Sacola de farmácia, lanche, chave, documento..."
                          className="w-full bg-[#070d14] border border-slate-700 rounded-xl px-3 py-2.5 text-sm text-white placeholder-slate-500"
                        />
                      </div>

                      <div>
                        <label className="block text-xs text-slate-400 mb-1">
                          Forma de Pagamento
                        </label>
                        <select
                          value={metodoPagamento}
                          onChange={(e) => setMetodoPagamento(e.target.value)}
                          className="w-full bg-[#070d14] border border-slate-700 rounded-xl px-3 py-2.5 text-sm text-white"
                        >
                          <option value="PIX Direto ao Entregador">
                            PIX Direto ao Entregador
                          </option>
                          <option value="Dinheiro na Entrega">Dinheiro na Entrega</option>
                        </select>
                      </div>

                      {/* Resumo da tarifa */}
                      <div className="bg-[#070d14] border border-slate-800 rounded-xl p-3.5 flex items-center justify-between">
                        <div>
                          <p className="text-xs text-slate-400">
                            Trajeto: <strong className="text-slate-200">{distancia} km</strong>{" "}
                            • ~{tempoMin} min
                          </p>
                          <p className="text-[11px] text-emerald-400 mt-0.5">
                            100% direto ao entregador (sem taxa extra ao cliente)
                          </p>
                        </div>
                        <div className="text-right">
                          <span className="text-xs text-slate-400 block">Valor</span>
                          <span className="text-xl font-extrabold text-emerald-400">
                            R$ {valorTotal.toFixed(2)}
                          </span>
                        </div>
                      </div>

                      <button
                        type="submit"
                        className="w-full py-3.5 rounded-xl bg-emerald-500 hover:bg-emerald-400 text-slate-950 font-extrabold text-sm shadow-lg shadow-emerald-500/20 flex items-center justify-center gap-2 transition"
                      >
                        <Send className="w-4 h-4" />
                        Chamar Entrega Elétrica
                      </button>
                    </form>
                  </div>
                )}
              </>
            )}

            {/* ================= ABA ENTREGADOR (AUTENTICADO) ================= */}
            {abaAtiva === "entregador" && entregadorAtual && (
              <div className="space-y-4">
                <div className="bg-[#0e1926] border border-slate-800 rounded-2xl p-4 space-y-3">
                  <div className="flex items-center justify-between">
                    <div>
                      <span className="text-[11px] font-semibold text-slate-400 uppercase tracking-wider block">
                        Entregador Autenticado (2FA)
                      </span>
                      <h2 className="font-bold text-white text-base mt-0.5">
                        {entregadorAtual.nome}
                      </h2>
                      <p className="text-xs text-slate-300">{entregadorAtual.veiculo}</p>
                    </div>

                    <button
                      onClick={handleAlternarOnline}
                      className={`px-4 py-2 rounded-xl font-extrabold text-xs transition ${
                        entregadorAtual.online
                          ? "bg-emerald-500 text-slate-950 shadow-lg shadow-emerald-500/25"
                          : "bg-slate-800 text-slate-300"
                      }`}
                    >
                      {entregadorAtual.online ? "● ONLINE" : "OFFLINE"}
                    </button>
                  </div>

                  <div className="bg-[#070d14] rounded-xl p-3 border border-slate-800 space-y-2.5">
                    <div className="flex items-center gap-1.5 flex-wrap">
                      <span
                        className={`text-[10px] font-bold px-2 py-0.5 rounded-full ${
                          entregadorAtual.status === "APROVADO"
                            ? "bg-emerald-500/20 text-emerald-400"
                            : entregadorAtual.status === "PENDENTE"
                            ? "bg-amber-500/20 text-amber-400"
                            : "bg-rose-500/20 text-rose-400"
                        }`}
                      >
                        {entregadorAtual.status}
                      </span>

                      <span className="text-[10px] font-semibold px-2 py-0.5 rounded-full bg-emerald-500/15 text-emerald-300">
                        ✓ Senha + 2FA Validados
                      </span>

                      {entregadorAtual.online && (
                        <span
                          className={`text-[10px] font-semibold px-2 py-0.5 rounded-full ${
                            gpsStatusEntregador === "ativo"
                              ? "bg-sky-500/20 text-sky-300"
                              : gpsStatusEntregador === "erro"
                              ? "bg-rose-500/20 text-rose-300"
                              : "bg-slate-800 text-slate-400"
                          }`}
                        >
                          {gpsStatusEntregador === "ativo" && "● GPS Real Ativo"}
                          {gpsStatusEntregador === "erro" && "Ligue o GPS"}
                          {gpsStatusEntregador === "inativo" && "Buscando GPS..."}
                        </span>
                      )}
                    </div>

                    <p className="text-[11px] text-slate-400">
                      RG: <span className="text-slate-200">{entregadorAtual.rg}</span> • CPF:{" "}
                      <span className="text-slate-200">{entregadorAtual.cpf}</span>
                    </p>
                    <p className="text-xs text-slate-400">
                      Seu PIX:{" "}
                      <span className="text-slate-200 font-mono">
                        {entregadorAtual.chavePix}
                      </span>
                    </p>

                    {/* Carteira de Créditos + Botão Comprar Créditos PIX */}
                    <div className="pt-2.5 border-t border-slate-800/80 space-y-2.5">
                      <div className="flex items-center justify-between text-xs">
                        <div className="flex items-center gap-1.5 text-slate-300">
                          <Wallet className="w-4 h-4 text-sky-400" />
                          {entregadorAtual.passeLivre ? (
                            <span className="text-sky-400 font-bold">
                              Passe Livre Ativo (0% desconto)
                            </span>
                          ) : (
                            <span>
                              Créditos:{" "}
                              <strong className="text-emerald-400">
                                R$ {Number(entregadorAtual.creditos || 0).toFixed(2)}
                              </strong>
                            </span>
                          )}
                        </div>
                        <span className="text-[11px] text-slate-500">
                          Taxa: {taxaPlataforma}%
                        </span>
                      </div>

                      {!entregadorAtual.passeLivre && (
                        <button
                          onClick={() => handleAbrirComprarCreditos(30)}
                          className="w-full py-2.5 rounded-xl bg-sky-500 hover:bg-sky-400 text-slate-950 font-extrabold text-xs flex items-center justify-center gap-1.5 shadow-md shadow-sky-500/15"
                        >
                          <QrCode className="w-4 h-4" />
                          Comprar Créditos PIX (Ver PIX da Plataforma)
                        </button>
                      )}
                    </div>
                  </div>
                </div>

                {/* Corrida em Andamento do Entregador */}
                {corridaAtivaEntregador ? (
                  <div className="bg-[#0e1926] border-2 border-emerald-500 rounded-2xl p-4 space-y-3 shadow-xl">
                    <div className="flex items-center justify-between">
                      <span className="text-xs font-bold uppercase text-emerald-400">
                        Corrida em Andamento
                      </span>
                      <span className="text-lg font-extrabold text-white">
                        Receber Direto: R$ {corridaAtivaEntregador.valor.toFixed(2)}
                      </span>
                    </div>

                    {corridaAtivaEntregador.pagamentoConfirmado ? (
                      <div className="bg-emerald-500/20 border border-emerald-500/40 rounded-xl px-3 py-2 text-xs font-bold text-emerald-300 flex items-center gap-2">
                        <CheckCircle2 className="w-4 h-4 shrink-0" />
                        Cliente informou que o PIX direto foi realizado!
                      </div>
                    ) : (
                      <div className="bg-amber-500/15 border border-amber-500/30 rounded-xl px-3 py-2 text-xs text-amber-200">
                        Cobrar <strong>R$ {corridaAtivaEntregador.valor.toFixed(2)}</strong>{" "}
                        direto do cliente ({corridaAtivaEntregador.metodoPagamento}).
                      </div>
                    )}

                    <div className="bg-[#070d14] p-3 rounded-xl text-xs space-y-3">
                      <div className="space-y-1">
                        <div className="flex items-center justify-between gap-2">
                          <span className="font-bold text-sky-400 uppercase">
                            1. Coleta • {corridaAtivaEntregador.coletaBairro}
                          </span>
                          <button
                            onClick={() =>
                              abrirRotaGoogleMaps({
                                lat: corridaAtivaEntregador.coletaCoords?.lat,
                                lng: corridaAtivaEntregador.coletaCoords?.lng,
                                textoBusca: `${corridaAtivaEntregador.enderecoColeta}, ${corridaAtivaEntregador.coletaBairro}`
                              })
                            }
                            className="px-2.5 py-1 rounded-lg bg-sky-500/20 border border-sky-500/40 text-sky-300 font-bold text-[11px] flex items-center gap-1 shrink-0"
                          >
                            <Navigation className="w-3 h-3" /> Rota Coleta
                          </button>
                        </div>
                        <p className="text-slate-200">
                          {corridaAtivaEntregador.enderecoColeta}
                        </p>
                      </div>

                      <div className="space-y-1 pt-2 border-t border-slate-800">
                        <div className="flex items-center justify-between gap-2">
                          <span className="font-bold text-amber-400 uppercase">
                            2. Entrega • {corridaAtivaEntregador.entregaBairro}
                          </span>
                          <button
                            onClick={() =>
                              abrirRotaGoogleMaps({
                                textoBusca: `${corridaAtivaEntregador.enderecoEntrega}, ${corridaAtivaEntregador.entregaBairro}`
                              })
                            }
                            className="px-2.5 py-1 rounded-lg bg-amber-500/20 border border-amber-500/40 text-amber-300 font-bold text-[11px] flex items-center gap-1 shrink-0"
                          >
                            <Navigation className="w-3 h-3" /> Rota Entrega
                          </button>
                        </div>
                        <p className="text-slate-200">
                          {corridaAtivaEntregador.enderecoEntrega}
                        </p>
                      </div>

                      <p className="text-slate-400 pt-2 border-t border-slate-800">
                        <strong>Cliente:</strong> {corridaAtivaEntregador.clienteNome} •{" "}
                        <strong>Item:</strong> {corridaAtivaEntregador.descricao}
                      </p>
                    </div>

                    {corridaAtivaEntregador.status === "coletando" ? (
                      <div className="space-y-2">
                        <button
                          onClick={() =>
                            handleAvancarStatusPedido(corridaAtivaEntregador, "em_rota")
                          }
                          className="w-full py-3 rounded-xl bg-sky-500 text-slate-950 font-extrabold text-sm"
                        >
                          Pacote Coletado • Iniciar Entrega
                        </button>
                        <button
                          onClick={() => handleRecusarCorrida(corridaAtivaEntregador)}
                          className="w-full py-2 rounded-xl bg-rose-950/70 hover:bg-rose-900 border border-rose-800/60 text-rose-300 font-bold text-xs flex items-center justify-center gap-1"
                        >
                          <XCircle className="w-3.5 h-3.5" /> Não posso ir • Devolver para
                          outro entregador
                        </button>
                      </div>
                    ) : (
                      <div className="space-y-2.5">
                        {corridaAtivaEntregador.codigoConfirmacao && (
                          <div className="bg-[#070d14] border border-slate-700 rounded-xl p-2.5 space-y-1.5">
                            <label className="block text-[11px] font-bold text-emerald-400">
                              Peça ao destinatário o Código de Entrega (4 dígitos):
                            </label>
                            <input
                              type="text"
                              inputMode="numeric"
                              maxLength={4}
                              value={codigoEntregaDigitado}
                              onChange={(e) =>
                                setCodigoEntregaDigitado(
                                  e.target.value.replace(/\D/g, "").slice(0, 4)
                                )
                              }
                              placeholder="0000"
                              className="w-full bg-[#0b1420] border border-slate-700 rounded-lg px-3 py-2 text-center font-mono text-base tracking-[0.35em] text-white"
                            />
                          </div>
                        )}
                        <button
                          onClick={() => {
                            if (
                              corridaAtivaEntregador.codigoConfirmacao &&
                              codigoEntregaDigitado.trim() !==
                                corridaAtivaEntregador.codigoConfirmacao
                            ) {
                              alert(
                                "Código de entrega incorreto. Solicite os 4 dígitos exibidos no app do cliente."
                              );
                              return;
                            }
                            handleAvancarStatusPedido(corridaAtivaEntregador, "concluida");
                            setCodigoEntregaDigitado("");
                          }}
                          className="w-full py-3 rounded-xl bg-emerald-500 text-slate-950 font-extrabold text-sm"
                        >
                          Finalizar Entrega (Código + PIX OK)
                        </button>
                      </div>
                    )}
                  </div>
                ) : (
                  /* Lista de Chamados Disponíveis */
                  <div className="space-y-3">
                    <h3 className="text-xs font-bold uppercase tracking-wider text-slate-400 flex items-center gap-2">
                      <Bell className="w-4 h-4 text-emerald-400" />
                      Chamados Disponíveis ({pedidosDisponiveis.length})
                    </h3>

                    {pedidosDisponiveis.length === 0 ? (
                      <div className="bg-[#0e1926] border border-slate-800 rounded-2xl p-6 text-center text-xs text-slate-400">
                        Nenhum chamado aguardando no momento. Mantenha o modo{" "}
                        <strong className="text-emerald-400">ONLINE</strong> ligado para
                        receber alertas e transmitir seu GPS.
                      </div>
                    ) : (
                      pedidosDisponiveis.map((ped) => {
                        const desconto = Number(
                          ((ped.valor * taxaPlataforma) / 100).toFixed(2)
                        );
                        return (
                          <div
                            key={ped.id}
                            className="bg-[#0e1926] border border-slate-700 rounded-2xl p-4 space-y-3"
                          >
                            <div className="flex items-start justify-between">
                              <div>
                                <p className="font-bold text-white text-sm">
                                  {ped.coletaBairro} → {ped.entregaBairro}
                                </p>
                                <p className="text-xs text-slate-400 mt-0.5">
                                  {ped.descricao} • {ped.distanciaKm} km
                                </p>
                              </div>
                              <div className="text-right">
                                <span className="text-lg font-extrabold text-emerald-400 block">
                                  R$ {ped.valor.toFixed(2)}
                                </span>
                                {!entregadorAtual?.passeLivre && (
                                  <span className="text-[10px] text-slate-400">
                                    Crédito: -R$ {desconto.toFixed(2)}
                                  </span>
                                )}
                              </div>
                            </div>

                            <div className="bg-[#070d14] rounded-xl p-2.5 border border-slate-800 space-y-1.5 text-xs">
                              <p className="text-slate-300">
                                <strong className="text-sky-400">Coleta:</strong>{" "}
                                {ped.enderecoColeta} ({ped.coletaBairro})
                              </p>
                              <p className="text-slate-300">
                                <strong className="text-amber-400">Entrega:</strong>{" "}
                                {ped.enderecoEntrega} ({ped.entregaBairro})
                              </p>
                            </div>

                            <div className="grid grid-cols-2 gap-2">
                              <button
                                onClick={() => handleRecusarCorrida(ped)}
                                className="py-2.5 rounded-xl bg-rose-950/70 hover:bg-rose-900 border border-rose-800/60 text-rose-300 font-bold text-xs flex items-center justify-center gap-1"
                              >
                                <XCircle className="w-4 h-4" /> Recusar Corrida
                              </button>

                              <button
                                onClick={() => handleAceitarCorrida(ped)}
                                disabled={aceitandoPedidoId === ped.id}
                                className="py-2.5 rounded-xl bg-emerald-500 hover:bg-emerald-400 disabled:opacity-60 text-slate-950 font-extrabold text-xs"
                              >
                                {aceitandoPedidoId === ped.id
                                  ? "Confirmando..."
                                  : "Aceitar Corrida"}
                              </button>
                            </div>
                          </div>
                        );
                      })
                    )}
                  </div>
                )}
              </div>
            )}

            {/* ================= ABA ADMINISTRADOR (OCULTA POR SENHA) ================= */}
            {abaAtiva === "admin" && adminDesbloqueado && (
              <div className="space-y-4">
                <div className="bg-amber-500/10 border border-amber-500/30 rounded-xl px-3.5 py-2.5 flex items-center justify-between">
                  <div className="flex items-center gap-2 text-xs text-amber-300 font-semibold">
                    <Unlock className="w-4 h-4" />
                    <span>Acesso Administrativo Liberado</span>
                  </div>
                  <button
                    onClick={handleTrancarAdmin}
                    className="px-3 py-1 rounded-lg bg-slate-800 hover:bg-slate-700 text-xs font-bold text-white flex items-center gap-1"
                  >
                    <LogOut className="w-3.5 h-3.5" /> Trancar Admin
                  </button>
                </div>

                <div className="grid grid-cols-3 gap-2.5">
                  <div className="bg-[#0e1926] border border-slate-800 rounded-xl p-3">
                    <span className="text-[11px] text-slate-400 block">
                      Faturamento Bruto
                    </span>
                    <span className="text-base font-extrabold text-white mt-1 block">
                      R$ {faturamentoBruto.toFixed(2)}
                    </span>
                  </div>
                  <div className="bg-[#0e1926] border border-slate-800 rounded-xl p-3">
                    <span className="text-[11px] text-slate-400 block">
                      Sua Taxa ({taxaPlataforma}%)
                    </span>
                    <span className="text-base font-extrabold text-emerald-400 mt-1 block">
                      R$ {comissaoTotal.toFixed(2)}
                    </span>
                  </div>
                  <div className="bg-[#0e1926] border border-slate-800 rounded-xl p-3">
                    <span className="text-[11px] text-slate-400 block">Ativas / Concl.</span>
                    <span className="text-base font-extrabold text-sky-400 mt-1 block">
                      {pedidosAtivos.length} / {pedidosConcluidos.length}
                    </span>
                  </div>
                </div>

                {/* Configuração da Sua Chave PIX para Receber Créditos & Taxa */}
                <form
                  onSubmit={handleSalvarConfigAdmin}
                  className="bg-[#0e1926] border border-sky-500/40 rounded-2xl p-4 space-y-3"
                >
                  <div className="flex items-center justify-between">
                    <h2 className="text-sm font-bold text-white flex items-center gap-2">
                      <KeyRound className="w-4 h-4 text-sky-400" />
                      Seu PIX para Receber Créditos dos Entregadores
                    </h2>
                    {configSalvaAviso && (
                      <span className="text-[11px] text-emerald-400 font-bold">✓ Salvo!</span>
                    )}
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                    <div>
                      <label className="block text-[11px] text-slate-400 mb-1">
                        Sua Chave PIX (CPF, Celular, E-mail ou Aleatória) *
                      </label>
                      <input
                        type="text"
                        required
                        value={adminPixChave}
                        onChange={(e) => setAdminPixChave(e.target.value)}
                        placeholder="Ex.: +5532999998888 ou CPF"
                        className="w-full bg-[#070d14] border border-slate-700 rounded-xl px-3 py-2 text-xs text-white"
                      />
                    </div>
                    <div>
                      <label className="block text-[11px] text-slate-400 mb-1">
                        Nome do Titular da Conta PIX
                      </label>
                      <input
                        type="text"
                        value={adminPixNome}
                        onChange={(e) => setAdminPixNome(e.target.value)}
                        placeholder="Ex.: PAULO CESAR SILVA"
                        className="w-full bg-[#070d14] border border-slate-700 rounded-xl px-3 py-2 text-xs text-white"
                      />
                    </div>
                  </div>

                  <div className="grid grid-cols-2 gap-2.5 items-end">
                    <div>
                      <label className="block text-[11px] text-slate-400 mb-1">
                        Seu WhatsApp (Comprovantes)
                      </label>
                      <input
                        type="text"
                        value={adminWhatsapp}
                        onChange={(e) => setAdminWhatsapp(e.target.value)}
                        placeholder="32999998888"
                        className="w-full bg-[#070d14] border border-slate-700 rounded-xl px-3 py-2 text-xs text-white"
                      />
                    </div>

                    <div>
                      <label className="block text-[11px] text-slate-400 mb-1">
                        Taxa Descontada por Corrida (%)
                      </label>
                      <input
                        type="number"
                        min="0"
                        max="50"
                        value={taxaPlataforma}
                        onChange={(e) => setTaxaPlataforma(e.target.value)}
                        className="w-full bg-[#070d14] border border-slate-700 rounded-xl px-3 py-2 text-xs font-bold text-emerald-400"
                      />
                    </div>
                  </div>

                  <button
                    type="submit"
                    className="w-full py-2.5 rounded-xl bg-sky-500 hover:bg-sky-400 text-slate-950 font-extrabold text-xs"
                  >
                    Salvar Chave PIX e Configurações
                  </button>
                </form>

                {/* Monitoramento GPS Real */}
                <div className="bg-[#0b1521] border border-slate-800 rounded-2xl p-3.5 space-y-2.5">
                  <div className="flex items-center justify-between text-xs">
                    <span className="px-2.5 py-1 rounded-full bg-emerald-500/15 text-emerald-400 font-semibold">
                      ● {entregadoresOnlineList.length} elétrico(s) online
                    </span>
                    <span className="text-sky-400 font-semibold">GPS Satélite Ativo</span>
                  </div>

                  {entregadoresOnlineList.length === 0 ? (
                    <p className="text-xs text-slate-400 py-2">
                      Nenhum entregador online transmitindo GPS no momento.
                    </p>
                  ) : (
                    <div className="space-y-2">
                      {entregadoresOnlineList.map((ent) => (
                        <div
                          key={ent.id}
                          className="bg-[#070d14] border border-slate-800 rounded-xl px-3 py-2 flex items-center justify-between"
                        >
                          <div>
                            <p className="text-xs font-bold text-white">{ent.nome}</p>
                            <p className="text-[11px] text-slate-400 font-mono">
                              {ent.lat && ent.lng
                                ? `Lat ${ent.lat} • Lng ${ent.lng}`
                                : "Aguardando sinal GPS do aparelho..."}
                            </p>
                          </div>
                          <button
                            onClick={() => abrirPontoNoMapa(ent.lat, ent.lng, ent.nome)}
                            className="px-2.5 py-1.5 rounded-lg bg-sky-500/20 hover:bg-sky-500/30 border border-sky-500/40 text-sky-300 font-bold text-[11px] flex items-center gap-1"
                          >
                            <MapPin className="w-3.5 h-3.5" /> Ver no Mapa
                          </button>
                        </div>
                      ))}
                    </div>
                  )}
                </div>

                {/* Histórico de Recargas PIX Validadas */}
                {recargasCreditos.length > 0 && (
                  <div className="bg-[#0e1926] border border-slate-800 rounded-2xl p-3.5 space-y-2">
                    <h2 className="text-xs font-bold uppercase tracking-wider text-emerald-400 flex items-center gap-1.5">
                      <Sparkles className="w-4 h-4" />
                      Recargas de Créditos Confirmadas ({recargasCreditos.length})
                    </h2>
                    <div className="space-y-1.5 max-h-40 overflow-y-auto">
                      {recargasCreditos.map((rec) => (
                        <div
                          key={rec.id}
                          className="bg-[#070d14] border border-slate-800 rounded-lg px-3 py-2 flex items-center justify-between text-xs"
                        >
                          <div>
                            <p className="font-bold text-white">{rec.entregadorNome}</p>
                            <p className="text-[10px] text-slate-400">
                              Cód. {rec.codigo} •{" "}
                              {new Date(rec.criadoEm).toLocaleString("pt-BR")}
                            </p>
                          </div>
                          <span className="font-extrabold text-emerald-400">
                            + R$ {Number(rec.valor).toFixed(2)}
                          </span>
                        </div>
                      ))}
                    </div>
                  </div>
                )}

                {/* Frota, Documentos & Créditos */}
                <div className="space-y-3">
                  <h2 className="text-sm font-bold text-white flex items-center gap-2">
                    <Bike className="w-4 h-4 text-emerald-400" />
                    Frota, Documentos & Créditos
                  </h2>

                  {entregadores.map((ent) => (
                    <div
                      key={ent.id}
                      className="bg-[#0e1926] border border-slate-800 rounded-2xl p-4 space-y-3"
                    >
                      <div className="flex items-start justify-between gap-2">
                        <div>
                          <h3 className="font-bold text-white text-base">{ent.nome}</h3>
                          <p className="text-[11px] text-slate-400">
                            RG:{" "}
                            <span className="text-slate-200">
                              {ent.rg || "Não informado"}
                            </span>{" "}
                            • CPF:{" "}
                            <span className="text-slate-200">
                              {ent.cpf || "Não informado"}
                            </span>
                          </p>
                          <p className="text-xs text-slate-300 mt-0.5">{ent.veiculo}</p>
                          <p className="text-[11px] text-emerald-400 mt-0.5">
                            {ent.categoria} — Dispensada de CNH (CONTRAN 996/2023)
                          </p>
                          <p className="text-[11px] text-slate-400 mt-1">
                            Chave PIX:{" "}
                            <span className="font-mono text-slate-200">{ent.chavePix}</span>
                          </p>
                        </div>
                        <span
                          className={`text-[10px] font-bold px-2.5 py-1 rounded-full shrink-0 ${
                            ent.status === "APROVADO"
                              ? "bg-emerald-500/20 text-emerald-400"
                              : ent.status === "PENDENTE"
                              ? "bg-amber-500/20 text-amber-400"
                              : "bg-rose-500/20 text-rose-400"
                          }`}
                        >
                          {ent.status}
                        </span>
                      </div>

                      {ent.fotoDocumento ? (
                        <div className="bg-[#070d14] border border-slate-800 rounded-xl p-2.5 flex items-center justify-between gap-3">
                          <div className="flex items-center gap-2.5">
                            <img
                              src={ent.fotoDocumento}
                              alt={`Documento ${ent.nome}`}
                              className="w-16 h-12 object-cover rounded-lg border border-slate-700"
                            />
                            <div>
                              <p className="text-xs font-semibold text-white">
                                Documento Anexado
                              </p>
                              <p className="text-[11px] text-slate-400">
                                Confira RG/CPF antes de aprovar
                              </p>
                            </div>
                          </div>
                          <button
                            onClick={() =>
                              setFotoModalAmpliada({
                                titulo: `${ent.nome} — RG ${ent.rg} • CPF ${ent.cpf}`,
                                src: ent.fotoDocumento
                              })
                            }
                            className="px-2.5 py-1.5 rounded-lg bg-sky-500/20 border border-sky-500/40 text-sky-300 font-bold text-[11px] flex items-center gap-1"
                          >
                            <Eye className="w-3.5 h-3.5" /> Ampliar
                          </button>
                        </div>
                      ) : (
                        <div className="bg-[#070d14] border border-slate-800/80 rounded-xl px-3 py-2 text-[11px] text-slate-500 flex items-center gap-1.5">
                          <ImageIcon className="w-3.5 h-3.5" /> Sem foto de documento anexada
                        </div>
                      )}

                      <div className="bg-[#070d14] border border-slate-800 rounded-xl p-3 space-y-2.5">
                        <div className="flex items-center justify-between text-xs">
                          <span className="text-slate-300">
                            Saldo Pré-Pago:{" "}
                            <strong className="text-emerald-400">
                              R$ {Number(ent.creditos || 0).toFixed(2)}
                            </strong>
                          </span>
                          <button
                            onClick={() =>
                              salvarEntregador({ ...ent, passeLivre: !ent.passeLivre })
                            }
                            className={`px-2.5 py-1 rounded-lg font-bold text-[11px] ${
                              ent.passeLivre
                                ? "bg-sky-500 text-slate-950"
                                : "bg-slate-800 text-slate-300"
                            }`}
                          >
                            {ent.passeLivre ? "★ Passe Livre Ativo" : "Ativar Passe Livre"}
                          </button>
                        </div>

                        <div className="flex items-center gap-1.5">
                          {[15, 30, 50].map((valorRecarga) => (
                            <button
                              key={valorRecarga}
                              onClick={() =>
                                salvarEntregador({
                                  ...ent,
                                  creditos: Number(
                                    ((ent.creditos || 0) + valorRecarga).toFixed(2)
                                  )
                                })
                              }
                              className="flex-1 py-1.5 rounded-lg bg-emerald-500/15 hover:bg-emerald-500/25 border border-emerald-500/30 text-emerald-400 font-bold text-xs"
                            >
                              + R$ {valorRecarga}
                            </button>
                          ))}
                          <button
                            onClick={() => salvarEntregador({ ...ent, creditos: 0 })}
                            className="px-2.5 py-1.5 rounded-lg bg-slate-800 text-slate-400 text-xs"
                          >
                            Zerar
                          </button>
                        </div>
                      </div>

                      <div className="grid grid-cols-2 gap-2">
                        <button
                          onClick={() => salvarEntregador({ ...ent, status: "APROVADO" })}
                          className="py-2 rounded-xl bg-emerald-500 hover:bg-emerald-400 text-slate-950 font-bold text-xs"
                        >
                          Aprovar
                        </button>
                        <button
                          onClick={() =>
                            salvarEntregador({ ...ent, status: "BLOQUEADO", online: false })
                          }
                          className="py-2 rounded-xl bg-rose-950/70 hover:bg-rose-900 text-rose-300 border border-rose-800/60 font-bold text-xs"
                        >
                          Reprovar / Bloquear
                        </button>
                      </div>
                    </div>
                  ))}
                </div>

                {/* Clientes Cadastrados com Foto do Documento */}
                {clientesCadastrados.length > 0 && (
                  <div className="space-y-2.5 pt-2">
                    <h2 className="text-sm font-bold text-white flex items-center gap-2">
                      <UserCheck className="w-4 h-4 text-sky-400" />
                      Clientes Cadastrados ({clientesCadastrados.length})
                    </h2>
                    {clientesCadastrados.map((cli) => (
                      <div
                        key={cli.id}
                        className="bg-[#0e1926] border border-slate-800 rounded-xl p-3 flex items-center justify-between gap-2"
                      >
                        <div>
                          <p className="text-xs font-bold text-white">{cli.nome}</p>
                          <p className="text-[11px] text-slate-400">
                            RG: {cli.rg} • CPF: {cli.cpf}
                          </p>
                        </div>
                        {cli.fotoDocumento && (
                          <button
                            onClick={() =>
                              setFotoModalAmpliada({
                                titulo: `Cliente: ${cli.nome} — RG ${cli.rg} • CPF ${cli.cpf}`,
                                src: cli.fotoDocumento
                              })
                            }
                            className="px-2.5 py-1.5 rounded-lg bg-sky-500/20 border border-sky-500/40 text-sky-300 font-bold text-[11px] flex items-center gap-1 shrink-0"
                          >
                            <Eye className="w-3.5 h-3.5" /> Ver Doc
                          </button>
                        )}
                      </div>
                    ))}
                  </div>
                )}
              </div>
            )}
          </>
        )}
      </main>

      {/* Modal de Compra de Créditos PIX do Entregador + Liberação Automática */}
      {modalComprarCreditoAberto && entregadorAtual && (
        <div className="fixed inset-0 bg-black/85 backdrop-blur-sm z-50 flex items-center justify-center p-4 overflow-y-auto">
          <div className="bg-[#0e1926] border border-sky-500/40 rounded-2xl p-5 max-w-md w-full space-y-4 shadow-2xl my-auto">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2 text-sky-400">
                <QrCode className="w-5 h-5" />
                <h3 className="font-bold text-base text-white">
                  Comprar Créditos via PIX
                </h3>
              </div>
              <button
                onClick={() => setModalComprarCreditoAberto(false)}
                className="p-1.5 rounded-lg bg-slate-800 text-slate-300"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            {!adminPixChave.trim() ? (
              <div className="bg-amber-500/15 border border-amber-500/40 rounded-xl p-3 text-xs text-amber-200">
                O administrador ainda não cadastrou a chave PIX recebedora no Painel Admin.
              </div>
            ) : (
              <>
                <div>
                  <label className="block text-xs text-slate-400 mb-1.5">
                    1. Escolha o valor da recarga:
                  </label>
                  <div className="grid grid-cols-3 gap-2">
                    {[15, 30, 50].map((v) => (
                      <button
                        key={v}
                        type="button"
                        onClick={() => {
                          setValorRecargaEscolhido(v);
                          setErroConfirmacaoPix("");
                          setSucessoConfirmacaoPix("");
                        }}
                        className={`py-2.5 rounded-xl font-extrabold text-sm border transition ${
                          valorRecargaEscolhido === v
                            ? "bg-emerald-500 text-slate-950 border-emerald-400"
                            : "bg-[#070d14] text-slate-200 border-slate-700"
                        }`}
                      >
                        R$ {v},00
                      </button>
                    ))}
                  </div>
                </div>

                {/* Dados PIX da Plataforma */}
                <div className="bg-[#070d14] border border-slate-800 rounded-xl p-3 space-y-2.5">
                  <div className="flex items-center justify-between text-xs">
                    <span className="text-slate-400">Favorecido:</span>
                    <strong className="text-white">{adminPixNome}</strong>
                  </div>
                  <div className="flex items-center justify-between text-xs">
                    <span className="text-slate-400">Chave PIX:</span>
                    <span className="font-mono text-emerald-400 font-bold">
                      {adminPixChave}
                    </span>
                  </div>
                  <div className="flex items-center justify-between text-xs">
                    <span className="text-slate-400">Identificador:</span>
                    <span className="font-mono text-sky-300">{codigoRecargaAtual}</span>
                  </div>

                  <button
                    type="button"
                    onClick={() => copiarPix(pixCopiaEColaRecargaAdmin, "recarga_brcode")}
                    className="w-full py-2.5 rounded-xl bg-emerald-500 hover:bg-emerald-400 text-slate-950 font-extrabold text-xs flex items-center justify-center gap-1.5"
                  >
                    {tipoCopiado === "recarga_brcode" ? (
                      <>
                        <Check className="w-4 h-4" /> PIX Copia e Cola Copiado!
                      </>
                    ) : (
                      <>
                        <Copy className="w-4 h-4" /> Copiar PIX Copia e Cola (R${" "}
                        {valorRecargaEscolhido.toFixed(2)})
                      </>
                    )}
                  </button>

                  <button
                    type="button"
                    onClick={() => copiarPix(adminPixChave, "recarga_chave")}
                    className="w-full py-2 rounded-xl bg-slate-800 hover:bg-slate-700 text-slate-200 font-semibold text-xs flex items-center justify-center gap-1.5"
                  >
                    {tipoCopiado === "recarga_chave" ? (
                      <>
                        <Check className="w-3.5 h-3.5 text-emerald-400" /> Chave PIX Copiada
                      </>
                    ) : (
                      <>
                        <Copy className="w-3.5 h-3.5" /> Copiar Apenas a Chave PIX
                      </>
                    )}
                  </button>
                </div>

                {/* Validação Automática do Comprovante / Payload PIX */}
                <form
                  onSubmit={handleConfirmarPagamentoCreditoAutomatico}
                  className="bg-[#070d14] border border-slate-800 rounded-xl p-3 space-y-2.5"
                >
                  <label className="block text-xs font-bold text-sky-300">
                    2. Liberação Automática de Crédito:
                  </label>
                  <p className="text-[11px] text-slate-400">
                    Após pagar no seu banco, cole aqui o texto do comprovante PIX (com o
                    ID E2E / valor R$ {valorRecargaEscolhido.toFixed(2)}) ou o código PIX
                    para validar e liberar o saldo na hora:
                  </p>
                  <textarea
                    rows={3}
                    required
                    value={comprovanteColado}
                    onChange={(e) => setComprovanteColado(e.target.value)}
                    placeholder="Cole aqui o comprovante PIX do banco ou o código PIX..."
                    className="w-full bg-[#0b1420] border border-slate-700 rounded-xl p-2.5 text-xs text-white placeholder-slate-500"
                  />

                  {erroConfirmacaoPix && (
                    <p className="text-xs text-rose-400 font-semibold">
                      {erroConfirmacaoPix}
                    </p>
                  )}

                  {sucessoConfirmacaoPix && (
                    <p className="text-xs text-emerald-400 font-bold">
                      {sucessoConfirmacaoPix}
                    </p>
                  )}

                  <button
                    type="submit"
                    className="w-full py-2.5 rounded-xl bg-sky-500 hover:bg-sky-400 text-slate-950 font-extrabold text-xs flex items-center justify-center gap-1.5"
                  >
                    <Sparkles className="w-4 h-4" />
                    Validar PIX e Liberar R$ {valorRecargaEscolhido.toFixed(2)} Agora
                  </button>
                </form>
              </>
            )}
          </div>
        </div>
      )}

      {/* Modal do Regulamento e Isenção de Responsabilidade */}
      {modalRegulamentoAberto && (
        <div className="fixed inset-0 bg-black/85 backdrop-blur-sm z-50 flex items-center justify-center p-4">
          <div className="bg-[#0e1926] border border-slate-700 rounded-2xl p-5 max-w-lg w-full max-h-[82vh] flex flex-col space-y-3 shadow-2xl">
            <div className="flex items-center justify-between border-b border-slate-800 pb-3">
              <div className="flex items-center gap-2 text-emerald-400">
                <Scale className="w-5 h-5" />
                <h3 className="font-bold text-base text-white">
                  Regulamento e Termo de Isenção
                </h3>
              </div>
              <button
                onClick={() => setModalRegulamentoAberto(false)}
                className="p-1.5 rounded-lg bg-slate-800 text-slate-300"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="overflow-y-auto space-y-3 pr-1 text-xs text-slate-300 leading-relaxed">
              {CLAUSULAS_REGULAMENTO.map((clausula) => (
                <div
                  key={clausula.titulo}
                  className="bg-[#070d14] border border-slate-800 rounded-xl p-3 space-y-1"
                >
                  <p className="font-bold text-emerald-400">{clausula.titulo}</p>
                  <p className="text-slate-300">{clausula.texto}</p>
                </div>
              ))}
            </div>

            <button
              onClick={() => setModalRegulamentoAberto(false)}
              className="w-full py-2.5 rounded-xl bg-emerald-500 text-slate-950 font-extrabold text-xs"
            >
              Fechar Regulamento
            </button>
          </div>
        </div>
      )}

      {/* Modal para Ampliar Foto do Documento no Painel Admin */}
      {fotoModalAmpliada && (
        <div className="fixed inset-0 bg-black/90 backdrop-blur-sm z-50 flex items-center justify-center p-4">
          <div className="bg-[#0e1926] border border-slate-700 rounded-2xl p-4 max-w-md w-full space-y-3">
            <div className="flex items-center justify-between gap-2">
              <p className="text-xs font-bold text-white">{fotoModalAmpliada.titulo}</p>
              <button
                onClick={() => setFotoModalAmpliada(null)}
                className="p-1.5 rounded-lg bg-slate-800 text-slate-300"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <img
              src={fotoModalAmpliada.src}
              alt="Documento ampliado"
              className="w-full max-h-[70vh] object-contain rounded-xl bg-black"
            />
          </div>
        </div>
      )}

      {/* Modal de Senha Secreta do Administrador */}
      {modalSenhaAberto && (
        <div className="fixed inset-0 bg-black/80 backdrop-blur-sm z-50 flex items-center justify-center p-4">
          <form
            onSubmit={handleConfirmarSenhaAdmin}
            className="bg-[#0e1926] border border-slate-700 rounded-2xl p-5 max-w-xs w-full space-y-4 shadow-2xl"
          >
            <div className="flex items-center gap-2 text-emerald-400">
              <Lock className="w-5 h-5" />
              <h3 className="font-bold text-base text-white">Acesso Restrito</h3>
            </div>
            <p className="text-xs text-slate-400">
              Digite a senha do administrador para liberar o painel de gestão.
            </p>
            <input
              type="password"
              inputMode="numeric"
              autoFocus
              value={senhaDigitada}
              onChange={(e) => setSenhaDigitada(e.target.value)}
              placeholder="••••••"
              className="w-full bg-[#070d14] border border-slate-700 rounded-xl px-3 py-2.5 text-center text-lg tracking-widest text-white"
            />
            {erroSenha && <p className="text-xs text-rose-400 text-center">{erroSenha}</p>}
            <div className="flex gap-2">
              <button
                type="button"
                onClick={() => setModalSenhaAberto(false)}
                className="flex-1 py-2.5 rounded-xl bg-slate-800 text-slate-300 text-xs font-bold"
              >
                Cancelar
              </button>
              <button
                type="submit"
                className="flex-1 py-2.5 rounded-xl bg-emerald-500 text-slate-950 text-xs font-extrabold"
              >
                Entrar
              </button>
            </div>
          </form>
        </div>
      )}

      {/* Barra Inferior (Exibida após autenticação ou desbloqueio Admin) */}
      {(sessaoUsuario || adminDesbloqueado) && (
        <nav className="fixed bottom-0 inset-x-0 bg-[#0b1420] border-t border-slate-800 px-4 py-2 z-30">
          <div
            className={`max-w-xl mx-auto grid ${
              sessaoUsuario && adminDesbloqueado ? "grid-cols-2" : "grid-cols-1"
            } gap-2`}
          >
            {sessaoUsuario?.tipo === "cliente" && (
              <button
                onClick={() => setAbaAtiva("cliente")}
                className={`py-2 rounded-xl flex flex-col items-center justify-center gap-1 text-xs font-bold transition ${
                  abaAtiva === "cliente"
                    ? "bg-emerald-500 text-slate-950"
                    : "text-slate-400 hover:text-white"
                }`}
              >
                <Package className="w-4 h-4" />
                Cliente ({sessaoUsuario.nome.split(" ")[0]})
              </button>
            )}

            {sessaoUsuario?.tipo === "entregador" && (
              <button
                onClick={() => setAbaAtiva("entregador")}
                className={`py-2 rounded-xl flex flex-col items-center justify-center gap-1 text-xs font-bold transition ${
                  abaAtiva === "entregador"
                    ? "bg-emerald-500 text-slate-950"
                    : "text-slate-400 hover:text-white"
                }`}
              >
                <Bike className="w-4 h-4" />
                Entregador ({sessaoUsuario.nome.split(" ")[0]})
              </button>
            )}

            {adminDesbloqueado && (
              <button
                onClick={() => setAbaAtiva("admin")}
                className={`py-2 rounded-xl flex flex-col items-center justify-center gap-1 text-xs font-bold transition ${
                  abaAtiva === "admin"
                    ? "bg-emerald-500 text-slate-950"
                    : "text-slate-400 hover:text-white"
                }`}
              >
                <ShieldCheck className="w-4 h-4" />
                Administrador
              </button>
            )}
          </div>
        </nav>
      )}
    </div>
  );
}
