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
  X,
  Scale,
  QrCode,
  Sparkles,
  KeyRound
} from 'lucide-react';
import { initializeApp, getApps, getApp } from 'firebase/app';
import {
  getFirestore,
  collection,
  doc,
  setDoc,
  onSnapshot,
  query,
  orderBy
} from 'firebase/firestore';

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
    titulo: "5. Veracidade Cadastral, Documentos e LGPD",
    texto:
      "O usuário declara sob as penas da lei que o nome completo, RG, CPF e foto de documento enviados são autênticos e próprios, autorizando seu armazenamento para segurança operacional, auditoria antifraude e cumprimento legal, nos termos da Lei Geral de Proteção de Dados (Lei nº 13.709/2018)."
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

// Gerador oficial de PIX Copia e Cola (EMV BR Code - Banco Central) com valor exato e TXID opcional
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

// Valida se o texto colado é um comprovante/payload PIX plausível com o valor ou chave esperada
function validarComprovanteOuPayloadPix(textoColado, valorEsperado, chaveAdmin) {
  const limpo = String(textoColado || "").trim();
  if (limpo.length < 15) return { ok: false, motivo: "Cole o código PIX ou texto do comprovante." };

  const valorStrPonto = Number(valorEsperado).toFixed(2);
  const valorStrVirgula = valorStrPonto.replace(".", ",");
  const semAcento = limpo
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toUpperCase();

  // Caso 1: Payload EMV BR Code oficial (000201...6304XXXX)
  if (limpo.startsWith("000201") && limpo.includes("BR.GOV.BCB.PIX") && limpo.length >= 60) {
    const temChave = chaveAdmin ? limpo.includes(chaveAdmin.trim()) : true;
    const temValor = limpo.includes(valorStrPonto);
    if (temChave && temValor) {
      return { ok: true, origem: "BRCODE_VALIDADO" };
    }
  }

  // Caso 2: Texto de comprovante bancário / ID EndToEnd (E + 31 caracteres alfanuméricos do BACEN)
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

  // Configurações globais da plataforma (incluindo Chave PIX do Admin para venda de créditos)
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
    const salvo = localStorage.getItem("ee_entregadores_v5");
    return salvo ? JSON.parse(salvo) : ENTREGADORES_INICIAIS;
  });

  const [clientesCadastrados, setClientesCadastrados] = useState(() => {
    const salvo = localStorage.getItem("ee_clientes_v5");
    return salvo ? JSON.parse(salvo) : [];
  });

  const [recargasCreditos, setRecargasCreditos] = useState(() => {
    const salvo = localStorage.getItem("ee_recargas_v5");
    return salvo ? JSON.parse(salvo) : [];
  });

  // Cadastro inicial obrigatório do Cliente
  const [perfilCliente, setPerfilCliente] = useState(() => {
    const salvo = localStorage.getItem("ee_cliente_atual_v5");
    return salvo ? JSON.parse(salvo) : null;
  });
  const [formClienteCadastro, setFormClienteCadastro] = useState({
    nome: "",
    rg: "",
    cpf: "",
    whatsapp: "",
    fotoDocumento: "",
    aceitouRegulamento: false
  });
  const [erroCadastroCliente, setErroCadastroCliente] = useState("");
  const [processandoFotoCliente, setProcessandoFotoCliente] = useState(false);

  const [pedidos, setPedidos] = useState(() => {
    const salvo = localStorage.getItem("ee_pedidos_v5");
    return salvo ? JSON.parse(salvo) : [];
  });

  // Recusas locais por entregador
  const [recusasPorEntregador, setRecusasPorEntregador] = useState(() => {
    const salvo = localStorage.getItem("ee_recusas_v5");
    return salvo ? JSON.parse(salvo) : {};
  });

  // Estado da Aba Cliente + Endereços explícitos de Coleta e Entrega
  const [coletaBairro, setColetaBairro] = useState("Centro");
  const [entregaBairro, setEntregaBairro] = useState("Barra");
  const [coletaCoords, setColetaCoords] = useState(null);
  const [buscandoGpsCliente, setBuscandoGpsCliente] = useState(false);
  const [enderecoColeta, setEnderecoColeta] = useState("");
  const [enderecoEntrega, setEnderecoEntrega] = useState("");
  const [descricaoPacote, setDescricaoPacote] = useState("");
  const [metodoPagamento, setMetodoPagamento] = useState("PIX Direto ao Entregador");
  const [pedidoAtivoId, setPedidoAtivoId] = useState(
    () => localStorage.getItem("ee_meu_pedido_v5") || ""
  );
  const [tipoCopiado, setTipoCopiado] = useState("");

  // Estado da Aba Entregador + Compra de Créditos PIX
  const [entregadorSelecionadoId, setEntregadorSelecionadoId] = useState(() => {
    return localStorage.getItem("ee_entregador_id_v5") || "";
  });
  const [gpsStatusEntregador, setGpsStatusEntregador] = useState("inativo");
  const [mostrarCadastroEntregador, setMostrarCadastroEntregador] = useState(false);
  const [erroCadastroEntregador, setErroCadastroEntregador] = useState("");
  const [processandoFotoEntregador, setProcessandoFotoEntregador] = useState(false);
  const [novoEntregador, setNovoEntregador] = useState({
    nome: "",
    rg: "",
    cpf: "",
    fotoDocumento: "",
    whatsapp: "",
    chavePix: "",
    veiculo: "",
    categoria: "Bicicleta Elétrica",
    potenciaW: 350,
    velMax: 32,
    aceitouRegulamento: false
  });

  // Modal de Compra de Créditos PIX do Entregador
  const [modalComprarCreditoAberto, setModalComprarCreditoAberto] = useState(false);
  const [valorRecargaEscolhido, setValorRecargaEscolhido] = useState(30);
  const [codigoRecargaAtual, setCodigoRecargaAtual] = useState("");
  const [comprovanteColado, setComprovanteColado] = useState("");
  const [erroConfirmacaoPix, setErroConfirmacaoPix] = useState("");
  const [sucessoConfirmacaoPix, setSucessoConfirmacaoPix] = useState("");

  const pedidosAnterioresCount = useRef(0);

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
        localStorage.setItem("ee_pedidos_v5", JSON.stringify(lista));
        setNuvemAtiva(true);

        const aguardando = lista.filter((p) => p.status === "aguardando").length;
        if (aguardando > pedidosAnterioresCount.current) {
          tocarAlertaSonoro();
        }
        pedidosAnterioresCount.current = aguardando;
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
          localStorage.setItem("ee_entregadores_v5", JSON.stringify(lista));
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
          localStorage.setItem("ee_clientes_v5", JSON.stringify(lista));
        }
      },
      () => {}
    );

    const unsubRecargas = onSnapshot(
      query(collection(db, "recargas"), orderBy("criadoEm", "desc")),
      (snapshot) => {
        const lista = snapshot.docs.map((d) => ({ id: d.id, ...d.data() }));
        setRecargasCreditos(lista);
        localStorage.setItem("ee_recargas_v5", JSON.stringify(lista));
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

  const entregadorAtual = entregadores.find((e) => e.id === entregadorSelecionadoId) || null;
  const cadastroEntregadorConcluido = Boolean(
    entregadorAtual &&
      entregadorAtual.nome &&
      validarRgReal(entregadorAtual.rg) &&
      limparDocumento(entregadorAtual.cpf).length === 11
  );

  // Rastreamento GPS real do entregador enquanto estiver ONLINE
  useEffect(() => {
    if (
      !entregadorAtual ||
      !cadastroEntregadorConcluido ||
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

    return () => navigator.geolocation.clearWatch(watchId);
  }, [
    db,
    entregadorAtual?.id,
    entregadorAtual?.online,
    entregadorAtual?.status,
    cadastroEntregadorConcluido
  ]);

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
    setAbaAtiva("cliente");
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
    localStorage.setItem("ee_pedidos_v5", JSON.stringify(atualizados));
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
    localStorage.setItem("ee_entregadores_v5", JSON.stringify(atualizados));
    if (db) {
      try {
        await setDoc(doc(db, "entregadores", ent.id), ent);
      } catch (e) {
        console.error(e);
      }
    }
  };

  // Salvar configurações do Admin (Chave PIX para recargas, Nome, WhatsApp e Taxa)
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

    // Evita reutilizar exatamente o mesmo comprovante/código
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
    localStorage.setItem("ee_recargas_v5", JSON.stringify(listaRecargasAtualizada));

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

  // Upload de foto do documento do Cliente
  const handleFotoClienteChange = async (e) => {
    const arquivo = e.target.files?.[0];
    if (!arquivo) return;
    setProcessandoFotoCliente(true);
    setErroCadastroCliente("");
    try {
      const base64 = await processarImagemDocumento(arquivo);
      setFormClienteCadastro((prev) => ({ ...prev, fotoDocumento: base64 }));
    } catch (err) {
      setErroCadastroCliente("Não foi possível ler a foto. Tente outra imagem.");
    } finally {
      setProcessandoFotoCliente(false);
    }
  };

  // Upload de foto do documento do Entregador
  const handleFotoEntregadorChange = async (e) => {
    const arquivo = e.target.files?.[0];
    if (!arquivo) return;
    setProcessandoFotoEntregador(true);
    setErroCadastroEntregador("");
    try {
      const base64 = await processarImagemDocumento(arquivo);
      setNovoEntregador((prev) => ({ ...prev, fotoDocumento: base64 }));
    } catch (err) {
      setErroCadastroEntregador("Não foi possível ler a foto do documento.");
    } finally {
      setProcessandoFotoEntregador(false);
    }
  };

  // Cadastro inicial obrigatório do Cliente
  const handleSalvarCadastroCliente = async (e) => {
    e.preventDefault();
    const nomeLimpo = formClienteCadastro.nome.trim();
    const rgLimpo = formClienteCadastro.rg.trim();
    const cpfDigitos = limparDocumento(formClienteCadastro.cpf);

    if (nomeLimpo.length < 5 || !nomeLimpo.includes(" ")) {
      setErroCadastroCliente("Informe seu nome e sobrenome completos.");
      return;
    }
    if (!validarRgReal(rgLimpo)) {
      setErroCadastroCliente("RG inválido ou fictício. Informe seu RG real.");
      return;
    }
    if (!validarCpfReal(cpfDigitos)) {
      setErroCadastroCliente("CPF inválido ou fictício. Verifique os dígitos do seu CPF.");
      return;
    }
    if (!formClienteCadastro.fotoDocumento) {
      setErroCadastroCliente("Anexe ou tire uma foto do seu RG ou CNH para validação.");
      return;
    }
    if (!formClienteCadastro.aceitouRegulamento) {
      setErroCadastroCliente(
        "Você precisa ler e aceitar o Regulamento e Termo de Isenção para continuar."
      );
      return;
    }

    setErroCadastroCliente("");
    const clienteObj = {
      id: `cli_${cpfDigitos}`,
      nome: nomeLimpo,
      rg: rgLimpo,
      cpf: formatarCpf(cpfDigitos),
      fotoDocumento: formClienteCadastro.fotoDocumento,
      whatsapp: formClienteCadastro.whatsapp.trim() || "",
      aceitouRegulamentoEm: Date.now(),
      cadastradoEm: Date.now()
    };

    setPerfilCliente(clienteObj);
    localStorage.setItem("ee_cliente_atual_v5", JSON.stringify(clienteObj));

    const atualizados = [
      clienteObj,
      ...clientesCadastrados.filter((c) => c.id !== clienteObj.id)
    ];
    setClientesCadastrados(atualizados);
    localStorage.setItem("ee_clientes_v5", JSON.stringify(atualizados));

    if (db) {
      try {
        await setDoc(doc(db, "clientes", clienteObj.id), clienteObj);
      } catch (err) {}
    }
  };

  // Cliente solicita nova entrega
  const handleCriarPedido = async (e) => {
    e.preventDefault();
    if (!perfilCliente) return;
    if (!enderecoColeta.trim() || !enderecoEntrega.trim() || !descricaoPacote.trim()) {
      return;
    }

    const novoPedido = {
      id: `ped_${Date.now()}`,
      clienteId: perfilCliente.id,
      clienteNome: perfilCliente.nome,
      clienteRg: perfilCliente.rg,
      clienteCpf: perfilCliente.cpf,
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
      criadoEm: Date.now()
    };

    await salvarPedido(novoPedido);
    setPedidoAtivoId(novoPedido.id);
    localStorage.setItem("ee_meu_pedido_v5", novoPedido.id);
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
    localStorage.removeItem("ee_meu_pedido_v5");
  };

  const handleSelecionarEntregador = (id) => {
    setEntregadorSelecionadoId(id);
    localStorage.setItem("ee_entregador_id_v5", id);
  };

  const handleAlternarOnline = async () => {
    if (!entregadorAtual || !cadastroEntregadorConcluido) {
      alert("Conclua o cadastro inicial com Nome, RG, CPF, foto e aceite do regulamento.");
      return;
    }
    if (entregadorAtual.status !== "APROVADO") {
      alert("Seu cadastro precisa estar APROVADO pelo administrador para ficar online.");
      return;
    }
    await salvarEntregador({
      ...entregadorAtual,
      online: !entregadorAtual.online
    });
  };

  // Cadastro inicial obrigatório do Entregador
  const handleCadastrarEntregador = async (e) => {
    e.preventDefault();
    const nomeLimpo = novoEntregador.nome.trim();
    const rgLimpo = novoEntregador.rg.trim();
    const cpfDigitos = limparDocumento(novoEntregador.cpf);

    if (nomeLimpo.length < 5 || !nomeLimpo.includes(" ")) {
      setErroCadastroEntregador("Informe o nome e sobrenome completos do entregador.");
      return;
    }
    if (!validarRgReal(rgLimpo)) {
      setErroCadastroEntregador("RG inválido ou fictício. Informe o RG real.");
      return;
    }
    if (!validarCpfReal(cpfDigitos)) {
      setErroCadastroEntregador("CPF inválido ou fictício. Verifique os dígitos do CPF.");
      return;
    }
    if (!novoEntregador.fotoDocumento) {
      setErroCadastroEntregador(
        "Tire ou anexe a foto do RG/CIN para homologação no Painel Admin."
      );
      return;
    }
    if (!novoEntregador.chavePix.trim() || !novoEntregador.veiculo.trim()) {
      setErroCadastroEntregador("Preencha a chave PIX e o veículo elétrico.");
      return;
    }
    if (!novoEntregador.aceitouRegulamento) {
      setErroCadastroEntregador(
        "Você precisa ler e aceitar o Regulamento e Isenção de Responsabilidade."
      );
      return;
    }

    setErroCadastroEntregador("");
    const potencia = Number(novoEntregador.potenciaW) || 350;
    const vel = Number(novoEntregador.velMax) || 32;
    const dentroContran = potencia <= 1000 && vel <= 32;

    const criado = {
      id: `ent_${cpfDigitos}_${Date.now()}`,
      nome: nomeLimpo,
      rg: rgLimpo,
      cpf: formatarCpf(cpfDigitos),
      fotoDocumento: novoEntregador.fotoDocumento,
      whatsapp: novoEntregador.whatsapp.trim() || "32999990000",
      chavePix: novoEntregador.chavePix.trim(),
      veiculo: `${novoEntregador.veiculo.trim()} (${potencia}W • ${vel} km/h)`,
      categoria: novoEntregador.categoria,
      potenciaW: potencia,
      velMax: vel,
      status: dentroContran ? "PENDENTE" : "BLOQUEADO",
      creditos: 0,
      passeLivre: false,
      online: false,
      lat: null,
      lng: null,
      gpsAtualizadoEm: null,
      aceitouRegulamentoEm: Date.now()
    };

    await salvarEntregador(criado);
    handleSelecionarEntregador(criado.id);
    setMostrarCadastroEntregador(false);
    setNovoEntregador({
      nome: "",
      rg: "",
      cpf: "",
      fotoDocumento: "",
      whatsapp: "",
      chavePix: "",
      veiculo: "",
      categoria: "Bicicleta Elétrica",
      potenciaW: 350,
      velMax: 32,
      aceitouRegulamento: false
    });
  };

  // Entregador recusa chamado disponível
  const handleRecusarCorrida = (pedidoId) => {
    if (!entregadorAtual) return;
    const atual = recusasPorEntregador[entregadorAtual.id] || [];
    if (!atual.includes(pedidoId)) {
      const atualizado = {
        ...recusasPorEntregador,
        [entregadorAtual.id]: [...atual, pedidoId]
      };
      setRecusasPorEntregador(atualizado);
      localStorage.setItem("ee_recusas_v5", JSON.stringify(atualizado));
    }
  };

  // Entregador aceita corrida e desconta crédito se não tiver Passe Livre
  const handleAceitarCorrida = async (pedido) => {
    if (!entregadorAtual || !cadastroEntregadorConcluido) {
      alert("Conclua o cadastro inicial com Nome, RG, CPF, foto e aceite do regulamento.");
      return;
    }
    if (entregadorAtual.status !== "APROVADO") {
      alert("Cadastro aguardando homologação CONTRAN 996/2023.");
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

    const novoSaldo = entregadorAtual.passeLivre
      ? entregadorAtual.creditos
      : Number((entregadorAtual.creditos - taxaCorrida).toFixed(2));

    await salvarEntregador({
      ...entregadorAtual,
      creditos: novoSaldo
    });

    await salvarPedido({
      ...pedido,
      status: "coletando",
      entregadorId: entregadorAtual.id,
      entregadorNome: entregadorAtual.nome,
      entregadorVeiculo: entregadorAtual.veiculo,
      entregadorPix: entregadorAtual.chavePix,
      entregadorWhatsapp: entregadorAtual.whatsapp,
      valorTaxa: taxaCorrida
    });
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
  const pedidosDisponiveis = pedidos.filter(
    (p) => p.status === "aguardando" && !recusadosAtual.includes(p.id)
  );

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

        <div className="flex items-center gap-2">
          <button
            onClick={() => setModalRegulamentoAberto(true)}
            className="px-2.5 py-1.5 rounded-xl bg-slate-800/90 hover:bg-slate-700 border border-slate-700 text-slate-200 text-[11px] font-semibold flex items-center gap-1"
            title="Ler Regulamento e Isenção de Responsabilidade"
          >
            <Scale className="w-3.5 h-3.5 text-emerald-400" />
            Regulamento
          </button>
        </div>
      </header>

      {/* Conteúdo Principal */}
      <main className="flex-1 max-w-xl w-full mx-auto p-4 space-y-4">
        {/* ================= ABA CLIENTE ================= */}
        {abaAtiva === "cliente" && (
          <>
            {!perfilCliente ? (
              /* Cadastro Inicial Obrigatório do Cliente */
              <form
                onSubmit={handleSalvarCadastroCliente}
                className="bg-[#0e1926] border border-emerald-500/40 rounded-2xl p-4 space-y-4 shadow-xl"
              >
                <div className="flex items-center gap-2 text-emerald-400">
                  <UserCheck className="w-5 h-5" />
                  <h2 className="font-bold text-base text-white">
                    Cadastro Inicial do Cliente
                  </h2>
                </div>
                <p className="text-xs text-slate-400">
                  Para solicitar entregas em Muriaé com segurança, informe seu nome
                  completo, RG, CPF verdadeiro, foto do documento e aceite o regulamento.
                </p>

                <div>
                  <label className="block text-xs text-slate-300 mb-1">
                    Nome e Sobrenome *
                  </label>
                  <input
                    type="text"
                    required
                    value={formClienteCadastro.nome}
                    onChange={(e) =>
                      setFormClienteCadastro({ ...formClienteCadastro, nome: e.target.value })
                    }
                    placeholder="Ex.: João Carlos da Silva"
                    className="w-full bg-[#070d14] border border-slate-700 rounded-xl px-3 py-2.5 text-sm text-white"
                  />
                </div>

                <div className="grid grid-cols-2 gap-3">
                  <div>
                    <label className="block text-xs text-slate-300 mb-1">RG *</label>
                    <input
                      type="text"
                      required
                      value={formClienteCadastro.rg}
                      onChange={(e) =>
                        setFormClienteCadastro({ ...formClienteCadastro, rg: e.target.value })
                      }
                      placeholder="Ex.: MG-14.892.310"
                      className="w-full bg-[#070d14] border border-slate-700 rounded-xl px-3 py-2.5 text-sm text-white"
                    />
                  </div>
                  <div>
                    <label className="block text-xs text-slate-300 mb-1">CPF *</label>
                    <input
                      type="text"
                      required
                      inputMode="numeric"
                      value={formClienteCadastro.cpf}
                      onChange={(e) =>
                        setFormClienteCadastro({
                          ...formClienteCadastro,
                          cpf: formatarCpf(e.target.value)
                        })
                      }
                      placeholder="000.000.000-00"
                      className="w-full bg-[#070d14] border border-slate-700 rounded-xl px-3 py-2.5 text-sm text-white"
                    />
                  </div>
                </div>

                {/* Upload / Câmera da Foto do Documento */}
                <div className="bg-[#070d14] border border-dashed border-slate-700 rounded-xl p-3 space-y-2">
                  <label className="block text-xs font-semibold text-slate-300">
                    Foto do Documento (RG ou CNH) *
                  </label>
                  <label className="w-full py-2.5 px-3 rounded-xl bg-slate-800 hover:bg-slate-700 text-sky-300 font-bold text-xs flex items-center justify-center gap-2 cursor-pointer">
                    <Camera className="w-4 h-4" />
                    {processandoFotoCliente
                      ? "Processando imagem..."
                      : formClienteCadastro.fotoDocumento
                      ? "Trocar Foto do Documento"
                      : "Tirar Foto ou Escolher da Galeria"}
                    <input
                      type="file"
                      accept="image/*"
                      capture="environment"
                      onChange={handleFotoClienteChange}
                      className="hidden"
                    />
                  </label>

                  {formClienteCadastro.fotoDocumento && (
                    <div className="pt-1 flex items-center gap-3">
                      <img
                        src={formClienteCadastro.fotoDocumento}
                        alt="Documento do cliente"
                        className="w-20 h-14 object-cover rounded-lg border border-emerald-500/40"
                      />
                      <span className="text-[11px] text-emerald-400 font-semibold">
                        ✓ Foto do documento anexada
                      </span>
                    </div>
                  )}
                </div>

                <div>
                  <label className="block text-xs text-slate-400 mb-1">
                    WhatsApp (opcional)
                  </label>
                  <input
                    type="text"
                    value={formClienteCadastro.whatsapp}
                    onChange={(e) =>
                      setFormClienteCadastro({
                        ...formClienteCadastro,
                        whatsapp: e.target.value
                      })
                    }
                    placeholder="Ex.: 32999998888"
                    className="w-full bg-[#070d14] border border-slate-700 rounded-xl px-3 py-2.5 text-sm text-white"
                  />
                </div>

                {/* Caixa de Aceite Obrigatório do Regulamento */}
                <div className="bg-[#070d14] border border-slate-800 rounded-xl p-3 space-y-2">
                  <label className="flex items-start gap-2.5 cursor-pointer text-xs text-slate-300">
                    <input
                      type="checkbox"
                      checked={formClienteCadastro.aceitouRegulamento}
                      onChange={(e) =>
                        setFormClienteCadastro({
                          ...formClienteCadastro,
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
                      , ciente de que a plataforma apenas conecta as partes e não responde
                      por acidentes de trânsito, extravios ou ocorrências na via.
                    </span>
                  </label>
                </div>

                {erroCadastroCliente && (
                  <p className="text-xs text-rose-400 font-semibold">
                    {erroCadastroCliente}
                  </p>
                )}

                <button
                  type="submit"
                  className="w-full py-3.5 rounded-xl bg-emerald-500 hover:bg-emerald-400 text-slate-950 font-extrabold text-sm"
                >
                  Concluir Cadastro e Continuar
                </button>
              </form>
            ) : pedidoClienteAtual &&
              !["concluida", "cancelado"].includes(pedidoClienteAtual.status) ? (
              <div className="bg-[#0e1926] border border-emerald-500/40 rounded-2xl p-4 space-y-4 shadow-xl">
                <div className="flex items-center justify-between">
                  <span className="text-xs font-bold uppercase tracking-wider px-2.5 py-1 rounded-full bg-emerald-500/20 text-emerald-400">
                    {pedidoClienteAtual.status === "aguardando" && "Procurando elétrico..."}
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

                  <p className="text-xs text-slate-400 pt-1 border-t border-slate-800/80">
                    <strong>Item:</strong> {pedidoClienteAtual.descricao}
                  </p>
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

                    {entregadorDoPedidoCliente?.lat && entregadorDoPedidoCliente?.lng && (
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
                                <Check className="w-3.5 h-3.5 text-emerald-400" /> Chave Copiada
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
                  <div className="flex items-center gap-3 text-xs text-slate-400 bg-[#081019] p-3 rounded-xl">
                    <Clock className="w-5 h-5 text-amber-400 animate-spin" />
                    <span>Chamando entregadores elétricos online em Muriaé...</span>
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
                {/* Identificação do Cliente Cadastrado */}
                <div className="bg-[#0b1521] border border-slate-800 rounded-xl px-3.5 py-2 flex items-center justify-between text-xs">
                  <div>
                    <span className="text-slate-400">Cliente: </span>
                    <strong className="text-white">{perfilCliente.nome}</strong>
                    <span className="text-slate-500 ml-2">CPF {perfilCliente.cpf}</span>
                  </div>
                  <span className="text-emerald-400 font-semibold">RG {perfilCliente.rg}</span>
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
                      <option value="PIX Direto ao Entregador">PIX Direto ao Entregador</option>
                      <option value="Dinheiro na Entrega">Dinheiro na Entrega</option>
                    </select>
                  </div>

                  {/* Resumo da tarifa */}
                  <div className="bg-[#070d14] border border-slate-800 rounded-xl p-3.5 flex items-center justify-between">
                    <div>
                      <p className="text-xs text-slate-400">
                        Trajeto: <strong className="text-slate-200">{distancia} km</strong> • ~
                        {tempoMin} min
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

        {/* ================= ABA ENTREGADOR ================= */}
        {abaAtiva === "entregador" && (
          <div className="space-y-4">
            {/* Cadastro Inicial Obrigatório ou Perfil do Entregador */}
            <div className="bg-[#0e1926] border border-slate-800 rounded-2xl p-4 space-y-3">
              <div className="flex items-center justify-between">
                <span className="text-xs font-semibold text-slate-400 uppercase tracking-wider flex items-center gap-1.5">
                  <FileText className="w-3.5 h-3.5 text-emerald-400" />
                  {cadastroEntregadorConcluido && !mostrarCadastroEntregador
                    ? "Perfil do Entregador"
                    : "Cadastro Inicial do Entregador"}
                </span>
                {cadastroEntregadorConcluido && (
                  <button
                    onClick={() => {
                      setErroCadastroEntregador("");
                      setMostrarCadastroEntregador(!mostrarCadastroEntregador);
                    }}
                    className="text-xs font-bold text-emerald-400 flex items-center gap-1"
                  >
                    <Plus className="w-3.5 h-3.5" />
                    {mostrarCadastroEntregador ? "Voltar" : "Novo Cadastro"}
                  </button>
                )}
              </div>

              {!cadastroEntregadorConcluido || mostrarCadastroEntregador ? (
                <form onSubmit={handleCadastrarEntregador} className="space-y-3 pt-1">
                  <input
                    type="text"
                    required
                    placeholder="Nome e sobrenome completos do entregador *"
                    value={novoEntregador.nome}
                    onChange={(e) =>
                      setNovoEntregador({ ...novoEntregador, nome: e.target.value })
                    }
                    className="w-full bg-[#070d14] border border-slate-700 rounded-xl px-3 py-2 text-sm text-white"
                  />

                  <div className="grid grid-cols-2 gap-2">
                    <input
                      type="text"
                      required
                      placeholder="RG verdadeiro *"
                      value={novoEntregador.rg}
                      onChange={(e) =>
                        setNovoEntregador({ ...novoEntregador, rg: e.target.value })
                      }
                      className="w-full bg-[#070d14] border border-slate-700 rounded-xl px-3 py-2 text-sm text-white"
                    />
                    <input
                      type="text"
                      required
                      inputMode="numeric"
                      placeholder="CPF (000.000.000-00) *"
                      value={novoEntregador.cpf}
                      onChange={(e) =>
                        setNovoEntregador({
                          ...novoEntregador,
                          cpf: formatarCpf(e.target.value)
                        })
                      }
                      className="w-full bg-[#070d14] border border-slate-700 rounded-xl px-3 py-2 text-sm text-white"
                    />
                  </div>

                  {/* Foto do Documento do Entregador */}
                  <div className="bg-[#070d14] border border-dashed border-slate-700 rounded-xl p-3 space-y-2">
                    <label className="block text-xs font-semibold text-slate-300">
                      Foto do RG ou CIN para Homologação *
                    </label>
                    <label className="w-full py-2 px-3 rounded-xl bg-slate-800 hover:bg-slate-700 text-sky-300 font-bold text-xs flex items-center justify-center gap-2 cursor-pointer">
                      <Camera className="w-4 h-4" />
                      {processandoFotoEntregador
                        ? "Processando foto..."
                        : novoEntregador.fotoDocumento
                        ? "Trocar Foto do Documento"
                        : "Tirar Foto ou Anexar Documento"}
                      <input
                        type="file"
                        accept="image/*"
                        capture="environment"
                        onChange={handleFotoEntregadorChange}
                        className="hidden"
                      />
                    </label>
                    {novoEntregador.fotoDocumento && (
                      <div className="pt-1 flex items-center gap-3">
                        <img
                          src={novoEntregador.fotoDocumento}
                          alt="Documento do entregador"
                          className="w-20 h-14 object-cover rounded-lg border border-emerald-500/40"
                        />
                        <span className="text-[11px] text-emerald-400 font-semibold">
                          ✓ Documento pronto para conferência do Admin
                        </span>
                      </div>
                    )}
                  </div>

                  <div className="grid grid-cols-2 gap-2">
                    <input
                      type="text"
                      placeholder="WhatsApp (329...)"
                      value={novoEntregador.whatsapp}
                      onChange={(e) =>
                        setNovoEntregador({ ...novoEntregador, whatsapp: e.target.value })
                      }
                      className="w-full bg-[#070d14] border border-slate-700 rounded-xl px-3 py-2 text-sm text-white"
                    />
                    <input
                      type="text"
                      required
                      placeholder="Sua Chave PIX (+5532...) *"
                      value={novoEntregador.chavePix}
                      onChange={(e) =>
                        setNovoEntregador({ ...novoEntregador, chavePix: e.target.value })
                      }
                      className="w-full bg-[#070d14] border border-slate-700 rounded-xl px-3 py-2 text-sm text-white"
                    />
                  </div>

                  <input
                    type="text"
                    required
                    placeholder="Modelo (Ex.: Oggi 8.3 E-Bike ou Patinete 800W) *"
                    value={novoEntregador.veiculo}
                    onChange={(e) =>
                      setNovoEntregador({ ...novoEntregador, veiculo: e.target.value })
                    }
                    className="w-full bg-[#070d14] border border-slate-700 rounded-xl px-3 py-2 text-sm text-white"
                  />

                  <div className="grid grid-cols-3 gap-2">
                    <select
                      value={novoEntregador.categoria}
                      onChange={(e) =>
                        setNovoEntregador({ ...novoEntregador, categoria: e.target.value })
                      }
                      className="bg-[#070d14] border border-slate-700 rounded-xl px-2 py-2 text-xs text-white"
                    >
                      <option value="Bicicleta Elétrica">E-Bike</option>
                      <option value="Autopropelido">Patinete / Autoprop.</option>
                    </select>
                    <input
                      type="number"
                      placeholder="Watts (até 1000)"
                      value={novoEntregador.potenciaW}
                      onChange={(e) =>
                        setNovoEntregador({ ...novoEntregador, potenciaW: e.target.value })
                      }
                      className="bg-[#070d14] border border-slate-700 rounded-xl px-2.5 py-2 text-xs text-white"
                    />
                    <input
                      type="number"
                      placeholder="Km/h (até 32)"
                      value={novoEntregador.velMax}
                      onChange={(e) =>
                        setNovoEntregador({ ...novoEntregador, velMax: e.target.value })
                      }
                      className="bg-[#070d14] border border-slate-700 rounded-xl px-2.5 py-2 text-xs text-white"
                    />
                  </div>

                  {/* Caixa de Aceite Obrigatório do Regulamento */}
                  <div className="bg-[#070d14] border border-slate-800 rounded-xl p-3">
                    <label className="flex items-start gap-2.5 cursor-pointer text-xs text-slate-300">
                      <input
                        type="checkbox"
                        checked={novoEntregador.aceitouRegulamento}
                        onChange={(e) =>
                          setNovoEntregador({
                            ...novoEntregador,
                            aceitouRegulamento: e.target.checked
                          })
                        }
                        className="mt-0.5 accent-emerald-500 w-4 h-4 shrink-0"
                      />
                      <span>
                        Li e aceito o{" "}
                        <button
                          type="button"
                          onClick={() => setModalRegulamentoAberto(true)}
                          className="text-emerald-400 underline font-bold"
                        >
                          Regulamento e Termo de Isenção
                        </button>
                        , assumindo total responsabilidade pela condução do veículo,
                        trânsito, acidentes e integridade das entregas.
                      </span>
                    </label>
                  </div>

                  {erroCadastroEntregador && (
                    <p className="text-xs text-rose-400 font-semibold">
                      {erroCadastroEntregador}
                    </p>
                  )}

                  <button
                    type="submit"
                    className="w-full py-2.5 rounded-xl bg-emerald-500 text-slate-950 font-bold text-xs"
                  >
                    Concluir Cadastro e Enviar para Homologação CONTRAN 996
                  </button>
                </form>
              ) : (
                <>
                  <select
                    value={entregadorAtual?.id || ""}
                    onChange={(e) => handleSelecionarEntregador(e.target.value)}
                    className="w-full bg-[#070d14] border border-slate-700 rounded-xl px-3 py-2.5 text-sm font-semibold text-white"
                  >
                    {entregadores.map((ent) => (
                      <option key={ent.id} value={ent.id}>
                        {ent.nome} — {ent.veiculo}
                      </option>
                    ))}
                  </select>

                  {entregadorAtual && (
                    <div className="bg-[#070d14] rounded-xl p-3 border border-slate-800 space-y-3">
                      <div className="flex items-center justify-between">
                        <div>
                          <div className="flex items-center gap-1.5">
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
                          <p className="text-[11px] text-slate-400 mt-1">
                            RG: <span className="text-slate-200">{entregadorAtual.rg}</span> •
                            CPF: <span className="text-slate-200">{entregadorAtual.cpf}</span>
                          </p>
                          <p className="text-xs text-slate-400 mt-0.5">
                            Seu PIX:{" "}
                            <span className="text-slate-200 font-mono">
                              {entregadorAtual.chavePix}
                            </span>
                          </p>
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

                      {/* Carteira de Créditos + Botão para Ver PIX do Admin e Comprar Créditos */}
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
                  )}
                </>
              )}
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
                    <p className="text-slate-200">{corridaAtivaEntregador.enderecoColeta}</p>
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
                    <p className="text-slate-200">{corridaAtivaEntregador.enderecoEntrega}</p>
                  </div>

                  <p className="text-slate-400 pt-2 border-t border-slate-800">
                    <strong>Cliente:</strong> {corridaAtivaEntregador.clienteNome} •{" "}
                    <strong>Item:</strong> {corridaAtivaEntregador.descricao}
                  </p>
                </div>

                {corridaAtivaEntregador.status === "coletando" ? (
                  <button
                    onClick={() =>
                      handleAvancarStatusPedido(corridaAtivaEntregador, "em_rota")
                    }
                    className="w-full py-3 rounded-xl bg-sky-500 text-slate-950 font-extrabold text-sm"
                  >
                    Pacote Coletado • Iniciar Entrega
                  </button>
                ) : (
                  <button
                    onClick={() =>
                      handleAvancarStatusPedido(corridaAtivaEntregador, "concluida")
                    }
                    className="w-full py-3 rounded-xl bg-emerald-500 text-slate-950 font-extrabold text-sm"
                  >
                    Finalizar Entrega (PIX Recebido)
                  </button>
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
                    <strong className="text-emerald-400">ONLINE</strong> ligado para receber
                    alertas e transmitir seu GPS.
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
                            onClick={() => handleRecusarCorrida(ped.id)}
                            className="py-2.5 rounded-xl bg-rose-950/70 hover:bg-rose-900 border border-rose-800/60 text-rose-300 font-bold text-xs flex items-center justify-center gap-1"
                          >
                            <XCircle className="w-4 h-4" /> Recusar Corrida
                          </button>

                          <button
                            onClick={() => handleAceitarCorrida(ped)}
                            className="py-2.5 rounded-xl bg-emerald-500 hover:bg-emerald-400 text-slate-950 font-extrabold text-xs"
                          >
                            Aceitar Corrida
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
                <span className="text-[11px] text-slate-400 block">Faturamento Bruto</span>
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
                          Cód. {rec.codigo} • {new Date(rec.criadoEm).toLocaleString("pt-BR")}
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
                        RG: <span className="text-slate-200">{ent.rg || "Não informado"}</span> •
                        CPF: <span className="text-slate-200">{ent.cpf || "Não informado"}</span>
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

                  {/* Miniatura da Foto do Documento do Entregador */}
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

      {/* Barra Inferior */}
      <nav className="fixed bottom-0 inset-x-0 bg-[#0b1420] border-t border-slate-800 px-4 py-2 z-30">
        <div
          className={`max-w-xl mx-auto grid ${
            adminDesbloqueado ? "grid-cols-3" : "grid-cols-2"
          } gap-2`}
        >
          <button
            onClick={() => setAbaAtiva("cliente")}
            className={`py-2 rounded-xl flex flex-col items-center justify-center gap-1 text-xs font-bold transition ${
              abaAtiva === "cliente"
                ? "bg-emerald-500 text-slate-950"
                : "text-slate-400 hover:text-white"
            }`}
          >
            <Package className="w-4 h-4" />
            Cliente
          </button>

          <button
            onClick={() => setAbaAtiva("entregador")}
            className={`py-2 rounded-xl flex flex-col items-center justify-center gap-1 text-xs font-bold transition ${
              abaAtiva === "entregador"
                ? "bg-emerald-500 text-slate-950"
                : "text-slate-400 hover:text-white"
            }`}
          >
            <Bike className="w-4 h-4" />
            Entregador
          </button>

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
    </div>
  );
}
