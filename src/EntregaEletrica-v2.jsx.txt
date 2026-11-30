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
  Crosshair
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

// Gerador oficial de PIX Copia e Cola (EMV BR Code - Banco Central) com valor exato
function gerarPixCopiaECola({ chave, nomeRecebedor, cidade = "MURIAE", valor }) {
  const pad2 = (n) => String(n).padStart(2, "0");
  const limparTexto = (txt, max) =>
    (txt || "ENTREGADOR")
      .normalize("NFD")
      .replace(/[\u0300-\u036f]/g, "")
      .replace(/[^a-zA-Z0-9 ]/g, "")
      .toUpperCase()
      .trim()
      .slice(0, max) || "ENTREGADOR";

  const chaveLimpa = String(chave || "").trim();
  const nomeLimpo = limparTexto(nomeRecebedor, 25);
  const cidadeLimpa = limparTexto(cidade, 15);
  const valorFormatado = Number(valor || 0).toFixed(2);

  const gui = "0014br.gov.bcb.pix";
  const campoChave = `01${pad2(chaveLimpa.length)}${chaveLimpa}`;
  const merchantAccountInfo = `26${pad2(gui.length + campoChave.length)}${gui}${campoChave}`;

  const payloadSemCrc = [
    "000201",
    merchantAccountInfo,
    "52040000",
    "5303986",
    `54${pad2(valorFormatado.length)}${valorFormatado}`,
    "5802BR",
    `59${pad2(nomeLimpo.length)}${nomeLimpo}`,
    `60${pad2(cidadeLimpa.length)}${cidadeLimpa}`,
    "62070503***",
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

  // Controle de 5 toques secretos no título
  const cliquesSecretosRef = useRef([]);

  // Estado do Firebase
  const [db, setDb] = useState(null);
  const [nuvemAtiva, setNuvemAtiva] = useState(false);

  // Configurações globais da plataforma
  const [taxaPlataforma, setTaxaPlataforma] = useState(15);

  // Dados principais
  const [entregadores, setEntregadores] = useState(() => {
    const salvo = localStorage.getItem("ee_entregadores_v2");
    return salvo ? JSON.parse(salvo) : ENTREGADORES_INICIAIS;
  });

  const [pedidos, setPedidos] = useState(() => {
    const salvo = localStorage.getItem("ee_pedidos_v2");
    return salvo ? JSON.parse(salvo) : [];
  });

  // Estado da Aba Cliente + GPS de Coleta
  const [coletaBairro, setColetaBairro] = useState("Centro");
  const [entregaBairro, setEntregaBairro] = useState("Barra");
  const [coletaCoords, setColetaCoords] = useState(null); // { lat, lng }
  const [buscandoGpsCliente, setBuscandoGpsCliente] = useState(false);
  const [enderecoDetalhes, setEnderecoDetalhes] = useState("");
  const [descricaoPacote, setDescricaoPacote] = useState("");
  const [nomeCliente, setNomeCliente] = useState("");
  const [metodoPagamento, setMetodoPagamento] = useState("PIX Direto ao Entregador");
  const [pedidoAtivoId, setPedidoAtivoId] = useState(
    () => localStorage.getItem("ee_meu_pedido") || ""
  );
  const [tipoCopiado, setTipoCopiado] = useState("");

  // Estado da Aba Entregador + GPS ao vivo
  const [entregadorSelecionadoId, setEntregadorSelecionadoId] = useState(() => {
    return localStorage.getItem("ee_entregador_id") || "ent_lucas";
  });
  const [gpsStatusEntregador, setGpsStatusEntregador] = useState("inativo"); // "ativo" | "erro" | "inativo"
  const [mostrarCadastroEntregador, setMostrarCadastroEntregador] = useState(false);
  const [novoEntregador, setNovoEntregador] = useState({
    nome: "",
    whatsapp: "",
    chavePix: "",
    veiculo: "",
    categoria: "Bicicleta Elétrica",
    potenciaW: 350,
    velMax: 32
  });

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
        localStorage.setItem("ee_pedidos_v2", JSON.stringify(lista));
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
          localStorage.setItem("ee_entregadores_v2", JSON.stringify(lista));
        }
      },
      () => {}
    );

    const unsubConfig = onSnapshot(
      doc(db, "config", "geral"),
      (snap) => {
        if (snap.exists() && typeof snap.data().taxaPlataforma === "number") {
          setTaxaPlataforma(snap.data().taxaPlataforma);
        }
      },
      () => {}
    );

    return () => {
      unsubPedidos();
      unsubEntregadores();
      unsubConfig();
    };
  }, [db]);

  const entregadorAtual =
    entregadores.find((e) => e.id === entregadorSelecionadoId) || entregadores[0];

  // Rastreamento GPS real do entregador enquanto estiver ONLINE
  useEffect(() => {
    if (!entregadorAtual || !entregadorAtual.online || entregadorAtual.status !== "APROVADO") {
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
        // Atualiza posição na nuvem a cada 8 segundos para economizar bateria e dados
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
  }, [db, entregadorAtual?.id, entregadorAtual?.online, entregadorAtual?.status]);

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
        if (!enderecoDetalhes.trim()) {
          setEnderecoDetalhes(`Localização GPS exata (${lat}, ${lng})`);
        }
      },
      () => {
        setBuscandoGpsCliente(false);
        alert("Não foi possível obter o GPS. Verifique se a localização do celular está ligada.");
      },
      { enableHighAccuracy: true, timeout: 12000 }
    );
  };

  // Abrir rota guiada no Google Maps (app nativo no Android)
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

  // Abrir ponto exato no Google Maps (para o Admin ver onde o entregador está)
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

  // Cálculo de distância real (usando GPS do cliente se disponível, ou coordenadas dos bairros)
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
    localStorage.setItem("ee_pedidos_v2", JSON.stringify(atualizados));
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
    localStorage.setItem("ee_entregadores_v2", JSON.stringify(atualizados));
    if (db) {
      try {
        await setDoc(doc(db, "entregadores", ent.id), ent);
      } catch (e) {
        console.error(e);
      }
    }
  };

  // Cliente solicita nova entrega
  const handleCriarPedido = async (e) => {
    e.preventDefault();
    if (!descricaoPacote.trim()) return;

    const novoPedido = {
      id: `ped_${Date.now()}`,
      clienteNome: nomeCliente.trim() || "Cliente Muriaé",
      coletaBairro,
      coletaCoords: coletaCoords || null,
      entregaBairro,
      enderecoDetalhes: enderecoDetalhes.trim() || "Endereço informado na coleta",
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
    localStorage.setItem("ee_meu_pedido", novoPedido.id);
    setDescricaoPacote("");
  };

  const handleSelecionarEntregador = (id) => {
    setEntregadorSelecionadoId(id);
    localStorage.setItem("ee_entregador_id", id);
  };

  const handleAlternarOnline = async () => {
    if (!entregadorAtual) return;
    if (entregadorAtual.status !== "APROVADO") {
      alert("Seu cadastro precisa estar APROVADO pelo administrador para ficar online.");
      return;
    }
    await salvarEntregador({
      ...entregadorAtual,
      online: !entregadorAtual.online
    });
  };

  const handleCadastrarEntregador = async (e) => {
    e.preventDefault();
    if (
      !novoEntregador.nome.trim() ||
      !novoEntregador.chavePix.trim() ||
      !novoEntregador.veiculo.trim()
    ) {
      return;
    }
    const potencia = Number(novoEntregador.potenciaW) || 350;
    const vel = Number(novoEntregador.velMax) || 32;
    const dentroContran = potencia <= 1000 && vel <= 32;

    const criado = {
      id: `ent_${Date.now()}`,
      nome: novoEntregador.nome.trim(),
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
      gpsAtualizadoEm: null
    };

    await salvarEntregador(criado);
    handleSelecionarEntregador(criado.id);
    setMostrarCadastroEntregador(false);
    setNovoEntregador({
      nome: "",
      whatsapp: "",
      chavePix: "",
      veiculo: "",
      categoria: "Bicicleta Elétrica",
      potenciaW: 350,
      velMax: 32
    });
  };

  // Entregador aceita corrida e desconta crédito se não tiver Passe Livre
  const handleAceitarCorrida = async (pedido) => {
    if (!entregadorAtual) return;
    if (entregadorAtual.status !== "APROVADO") {
      alert("Cadastro aguardando homologação CONTRAN 996/2023.");
      return;
    }

    const taxaCorrida = Number(((pedido.valor * taxaPlataforma) / 100).toFixed(2));

    if (!entregadorAtual.passeLivre && entregadorAtual.creditos < taxaCorrida) {
      alert(
        `Saldo de créditos insuficiente (R$ ${entregadorAtual.creditos.toFixed(
          2
        )}). Faça uma recarga PIX com o administrador para liberar novas corridas.`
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

  // Atualizar taxa da plataforma no Admin
  const handleAlterarTaxa = async (novaTaxa) => {
    const valor = Math.max(0, Math.min(50, Number(novaTaxa) || 0));
    setTaxaPlataforma(valor);
    if (db) {
      try {
        await setDoc(doc(db, "config", "geral"), { taxaPlataforma: valor }, { merge: true });
      } catch (e) {}
    }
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
  const pedidosDisponiveis = pedidos.filter((p) => p.status === "aguardando");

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

        <div className="text-right">
          <div className="text-[10px] uppercase tracking-wider text-slate-500">
            Ambiente
          </div>
          <div className="text-xs font-semibold text-sky-400">
            {abaAtiva === "cliente" && "Cliente"}
            {abaAtiva === "entregador" && "Entregador"}
            {abaAtiva === "admin" && "Painel Admin"}
          </div>
        </div>
      </header>

      {/* Conteúdo Principal */}
      <main className="flex-1 max-w-xl w-full mx-auto p-4 space-y-4">
        {/* ================= ABA CLIENTE ================= */}
        {abaAtiva === "cliente" && (
          <>
            {pedidoClienteAtual && pedidoClienteAtual.status !== "concluida" ? (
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

                <div className="bg-[#081019] rounded-xl p-3 space-y-2 text-sm border border-slate-800">
                  <div className="flex items-center gap-2 text-slate-300">
                    <span className="w-2.5 h-2.5 rounded-full bg-sky-400" />
                    <strong>Coleta:</strong> {pedidoClienteAtual.coletaBairro}
                  </div>
                  <div className="flex items-center gap-2 text-slate-300">
                    <span className="w-2.5 h-2.5 rounded-full bg-amber-400" />
                    <strong>Entrega:</strong> {pedidoClienteAtual.entregaBairro}
                  </div>
                  <p className="text-xs text-slate-400 pt-1">
                    {pedidoClienteAtual.descricao} ({pedidoClienteAtual.enderecoDetalhes})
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

                    {/* Botão para ver GPS ao vivo do entregador no Google Maps */}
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
                  <button
                    onClick={() => {
                      setPedidoAtivoId("");
                      localStorage.removeItem("ee_meu_pedido");
                    }}
                    className="px-4 py-2.5 rounded-xl bg-slate-800 text-slate-300 text-xs font-semibold"
                  >
                    Novo Pedido
                  </button>
                </div>
              </div>
            ) : (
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

                <div className="grid grid-cols-2 gap-3">
                  <div>
                    <label className="block text-xs text-slate-400 mb-1">
                      Bairro de Coleta
                    </label>
                    <select
                      value={coletaBairro}
                      onChange={(e) => {
                        setColetaBairro(e.target.value);
                        setColetaCoords(null);
                      }}
                      className="w-full bg-[#070d14] border border-slate-700 rounded-xl px-3 py-2.5 text-sm text-white"
                    >
                      {BAIRROS_MURIAE.map((b) => (
                        <option key={b.nome} value={b.nome}>
                          {b.nome}
                        </option>
                      ))}
                    </select>
                  </div>

                  <div>
                    <label className="block text-xs text-slate-400 mb-1">
                      Bairro de Entrega
                    </label>
                    <select
                      value={entregaBairro}
                      onChange={(e) => setEntregaBairro(e.target.value)}
                      className="w-full bg-[#070d14] border border-slate-700 rounded-xl px-3 py-2.5 text-sm text-white"
                    >
                      {BAIRROS_MURIAE.map((b) => (
                        <option key={b.nome} value={b.nome}>
                          {b.nome}
                        </option>
                      ))}
                    </select>
                  </div>
                </div>

                {/* Botão para capturar localização GPS exata do cliente na coleta */}
                <div className="flex items-center justify-between bg-[#070d14] border border-slate-800 rounded-xl px-3 py-2">
                  <span className="text-[11px] text-slate-400">
                    {coletaCoords
                      ? `✓ GPS exato capturado (${coletaCoords.lat}, ${coletaCoords.lng})`
                      : "Quer marcar sua localização GPS exata para coleta?"}
                  </span>
                  <button
                    type="button"
                    onClick={handleUsarMeuGpsColeta}
                    disabled={buscandoGpsCliente}
                    className="px-2.5 py-1.5 rounded-lg bg-sky-500/20 hover:bg-sky-500/30 border border-sky-500/40 text-sky-300 font-bold text-[11px] flex items-center gap-1 shrink-0"
                  >
                    <Crosshair className="w-3.5 h-3.5" />
                    {buscandoGpsCliente ? "Buscando..." : "Usar meu GPS"}
                  </button>
                </div>

                <div>
                  <label className="block text-xs text-slate-400 mb-1">
                    Rua, Número ou Ponto de Referência
                  </label>
                  <input
                    type="text"
                    value={enderecoDetalhes}
                    onChange={(e) => setEnderecoDetalhes(e.target.value)}
                    placeholder="Ex.: Rua Cel. Marciano Rodrigues, 120 - Loja"
                    className="w-full bg-[#070d14] border border-slate-700 rounded-xl px-3 py-2.5 text-sm text-white placeholder-slate-500"
                  />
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

                <div className="grid grid-cols-2 gap-3">
                  <div>
                    <label className="block text-xs text-slate-400 mb-1">
                      Seu Nome / Loja
                    </label>
                    <input
                      type="text"
                      value={nomeCliente}
                      onChange={(e) => setNomeCliente(e.target.value)}
                      placeholder="Ex.: Farmácia Central"
                      className="w-full bg-[#070d14] border border-slate-700 rounded-xl px-3 py-2.5 text-sm text-white placeholder-slate-500"
                    />
                  </div>
                  <div>
                    <label className="block text-xs text-slate-400 mb-1">
                      Pagamento
                    </label>
                    <select
                      value={metodoPagamento}
                      onChange={(e) => setMetodoPagamento(e.target.value)}
                      className="w-full bg-[#070d14] border border-slate-700 rounded-xl px-3 py-2.5 text-sm text-white"
                    >
                      <option value="PIX Direto ao Entregador">PIX Direto</option>
                      <option value="Dinheiro na Entrega">Dinheiro</option>
                    </select>
                  </div>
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
            )}
          </>
        )}

        {/* ================= ABA ENTREGADOR ================= */}
        {abaAtiva === "entregador" && (
          <div className="space-y-4">
            {/* Seletor de Perfil do Entregador */}
            <div className="bg-[#0e1926] border border-slate-800 rounded-2xl p-4 space-y-3">
              <div className="flex items-center justify-between">
                <span className="text-xs font-semibold text-slate-400 uppercase tracking-wider">
                  Perfil do Entregador
                </span>
                <button
                  onClick={() => setMostrarCadastroEntregador(!mostrarCadastroEntregador)}
                  className="text-xs font-bold text-emerald-400 flex items-center gap-1"
                >
                  <Plus className="w-3.5 h-3.5" />
                  {mostrarCadastroEntregador ? "Cancelar" : "Novo Cadastro"}
                </button>
              </div>

              {mostrarCadastroEntregador ? (
                <form onSubmit={handleCadastrarEntregador} className="space-y-3 pt-1">
                  <input
                    type="text"
                    required
                    placeholder="Nome completo *"
                    value={novoEntregador.nome}
                    onChange={(e) =>
                      setNovoEntregador({ ...novoEntregador, nome: e.target.value })
                    }
                    className="w-full bg-[#070d14] border border-slate-700 rounded-xl px-3 py-2 text-sm text-white"
                  />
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
                      placeholder="Chave PIX (se tel, +5532...)*"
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
                  <button
                    type="submit"
                    className="w-full py-2.5 rounded-xl bg-emerald-500 text-slate-950 font-bold text-xs"
                  >
                    Enviar para Homologação CONTRAN 996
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
                          <p className="text-xs text-slate-400 mt-1">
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

                      {/* Carteira de Créditos / Passe Livre */}
                      <div className="pt-2 border-t border-slate-800/80 flex items-center justify-between text-xs">
                        <div className="flex items-center gap-1.5 text-slate-300">
                          <Wallet className="w-4 h-4 text-sky-400" />
                          {entregadorAtual.passeLivre ? (
                            <span className="text-sky-400 font-bold">
                              Passe Livre Ativo (0% desconto)
                            </span>
                          ) : (
                            <span>
                              Créditos Plataforma:{" "}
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
                    </div>
                  )}
                </>
              )}
            </div>

            {/* Corrida em Andamento do Entregador com Navegação Google Maps */}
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

                <div className="bg-[#070d14] p-3 rounded-xl text-sm space-y-2.5">
                  <div className="flex items-center justify-between gap-2">
                    <p>
                      <strong className="text-sky-400">1. Coleta:</strong>{" "}
                      {corridaAtivaEntregador.coletaBairro}
                    </p>
                    <button
                      onClick={() =>
                        abrirRotaGoogleMaps({
                          lat: corridaAtivaEntregador.coletaCoords?.lat,
                          lng: corridaAtivaEntregador.coletaCoords?.lng,
                          textoBusca: `${corridaAtivaEntregador.enderecoDetalhes}, ${corridaAtivaEntregador.coletaBairro}`
                        })
                      }
                      className="px-2.5 py-1 rounded-lg bg-sky-500/20 border border-sky-500/40 text-sky-300 font-bold text-[11px] flex items-center gap-1 shrink-0"
                    >
                      <Navigation className="w-3 h-3" /> Rota Coleta
                    </button>
                  </div>

                  <div className="flex items-center justify-between gap-2">
                    <p>
                      <strong className="text-amber-400">2. Entrega:</strong>{" "}
                      {corridaAtivaEntregador.entregaBairro}
                    </p>
                    <button
                      onClick={() =>
                        abrirRotaGoogleMaps({
                          textoBusca: `${corridaAtivaEntregador.entregaBairro}`
                        })
                      }
                      className="px-2.5 py-1 rounded-lg bg-amber-500/20 border border-amber-500/40 text-amber-300 font-bold text-[11px] flex items-center gap-1 shrink-0"
                    >
                      <Navigation className="w-3 h-3" /> Rota Entrega
                    </button>
                  </div>

                  <p className="text-xs text-slate-400 pt-1 border-t border-slate-800">
                    {corridaAtivaEntregador.enderecoDetalhes} —{" "}
                    {corridaAtivaEntregador.descricao}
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

                        <button
                          onClick={() => handleAceitarCorrida(ped)}
                          className="w-full py-2.5 rounded-xl bg-emerald-500 hover:bg-emerald-400 text-slate-950 font-extrabold text-xs"
                        >
                          Aceitar Corrida Agora
                        </button>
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
            {/* Barra de Controle Exclusivo do Admin */}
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

            {/* Cards Financeiros */}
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

            {/* Monitoramento GPS Real da Frota Online em Muriaé */}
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

            {/* Configuração de Taxa da Plataforma */}
            <div className="bg-[#0e1926] border border-slate-800 rounded-2xl p-3.5 flex items-center justify-between">
              <div>
                <p className="text-xs font-bold text-white">
                  Desconto por Corrida (Créditos)
                </p>
                <p className="text-[11px] text-slate-400">
                  Percentual descontado do saldo do entregador ao aceitar
                </p>
              </div>
              <div className="flex items-center gap-1.5">
                <input
                  type="number"
                  min="0"
                  max="50"
                  value={taxaPlataforma}
                  onChange={(e) => handleAlterarTaxa(e.target.value)}
                  className="w-16 bg-[#070d14] border border-slate-700 rounded-lg px-2 py-1.5 text-sm font-bold text-emerald-400 text-center"
                />
                <span className="text-sm font-bold text-slate-400">%</span>
              </div>
            </div>

            {/* Frota, Homologação CONTRAN & Controle de Créditos/Mensalidade */}
            <div className="space-y-3">
              <h2 className="text-sm font-bold text-white flex items-center gap-2">
                <Bike className="w-4 h-4 text-emerald-400" />
                Frota, Homologação & Créditos
              </h2>

              {entregadores.map((ent) => (
                <div
                  key={ent.id}
                  className="bg-[#0e1926] border border-slate-800 rounded-2xl p-4 space-y-3"
                >
                  <div className="flex items-start justify-between gap-2">
                    <div>
                      <h3 className="font-bold text-white text-base">{ent.nome}</h3>
                      <p className="text-xs text-slate-300">{ent.veiculo}</p>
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

                  {/* Controle de Créditos Pré-Pagos & Passe Livre */}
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

                  {/* Botões Aprovar / Bloquear */}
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
          </div>
        )}
      </main>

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

      {/* Barra Inferior (Apenas Cliente e Entregador visíveis por padrão) */}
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
