import React, { useState, useEffect, useRef, useMemo } from 'react';
import {
  Bike, Zap, MapPin, Navigation, Package, ShieldCheck, ShieldAlert,
  CreditCard, QrCode, Wallet, User, Users, Settings, CheckCircle2,
  XCircle, Clock, Send, Star, AlertTriangle, DollarSign, TrendingUp,
  Power, Camera, FileText, MessageSquare, Phone, Plus, Trash2,
  Eye, Lock, Unlock, Building2, ChevronRight, Info, Award,
  Sliders, RefreshCw, Check, X, Upload, Map
} from 'lucide-react';
import { initializeApp, getApps } from 'firebase/app';
import { getFirestore, doc, setDoc, onSnapshot } from 'firebase/firestore';

const STORAGE_KEY = 'entrega_eletrica_v1_db';

// Validador de CPF brasileiro
function validarCPF(cpfRaw) {
  const cpf = (cpfRaw || '').replace(/\D/g, '');
  if (cpf.length !== 11 || /^(\d)\1+$/.test(cpf)) return false;
  let soma = 0;
  for (let i = 0; i < 9; i++) soma += parseInt(cpf.charAt(i)) * (10 - i);
  let resto = (soma * 10) % 11;
  if (resto === 10 || resto === 11) resto = 0;
  if (resto !== parseInt(cpf.charAt(9))) return false;
  soma = 0;
  for (let i = 0; i < 10; i++) soma += parseInt(cpf.charAt(i)) * (11 - i);
  resto = (soma * 10) % 11;
  if (resto === 10 || resto === 11) resto = 0;
  return resto === parseInt(cpf.charAt(10));
}

function formatarCPF(v) {
  const d = v.replace(/\D/g, '').slice(0, 11);
  return d
    .replace(/(\d{3})(\d)/, '$1.$2')
    .replace(/(\d{3})(\d)/, '$1.$2')
    .replace(/(\d{3})(\d{1,2})$/, '$1-$2');
}

function formatarTelefone(v) {
  const d = v.replace(/\D/g, '').slice(0, 11);
  if (d.length <= 10) {
    return d.replace(/(\d{2})(\d{4})(\d{0,4})/, '($1) $2-$3').trim();
  }
  return d.replace(/(\d{2})(\d{5})(\d{0,4})/, '($1) $2-$3').trim();
}

// Validador Legal — Resolução CONTRAN nº 996/2023
function validarVeiculoContran996(veiculo) {
  const potencia = Number(veiculo.potenciaWatts) || 0;
  const velMax = Number(veiculo.velocidadeMax) || 0;
  const largura = Number(veiculo.larguraCm) || 0;
  const entreEixos = Number(veiculo.entreEixosCm) || 0;
  const possuiCnhAcc = Boolean(veiculo.possuiCnhAcc);
  const temAcelerador = Boolean(veiculo.temAcelerador);
  const equipamentosOk = Boolean(veiculo.equipamentosObrigatorios);

  if (!equipamentosOk) {
    return {
      permitido: false,
      exigeHabilitacao: false,
      categoriaLegal: 'Irregular (Falta Equipamento Obrigatório)',
      motivo: 'A Resolução CONTRAN nº 996/2023 exige indicador de velocidade, campainha, sinalização noturna (dianteira, traseira e lateral) e espelho retrovisor.'
    };
  }

  if (veiculo.tipo === 'bicicleta_convencional') {
    return {
      permitido: true,
      exigeHabilitacao: false,
      categoriaLegal: 'Bicicleta Convencional (Art. 2º CTB)',
      motivo: 'Dispensada de registro, licenciamento e CNH/ACC.'
    };
  }

  if (veiculo.tipo === 'bicicleta_eletrica') {
    if (potencia <= 1000 && velMax <= 32 && !temAcelerador) {
      return {
        permitido: true,
        exigeHabilitacao: false,
        categoriaLegal: 'Bicicleta Elétrica — Dispensada de CNH (CONTRAN 996/2023, Art. 2º, II)',
        motivo: 'Enquadrada dentro do limite legal (até 1.000W, até 32 km/h, pedal assistido sem acelerador).'
      };
    }
    if (possuiCnhAcc) {
      return {
        permitido: true,
        exigeHabilitacao: true,
        categoriaLegal: 'Ciclomotor Equiparado (Habilitado ACC/CNH A)',
        motivo: 'Excede limites de bike elétrica (1.000W / 32 km/h ou possui acelerador), porém o entregador declarou ACC/CNH A.'
      };
    }
    return {
      permitido: false,
      exigeHabilitacao: true,
      categoriaLegal: 'Bloqueado — Exige ACC ou CNH Categoria A',
      motivo: 'Veículo com acelerador, potência acima de 1.000W ou velocidade superior a 32 km/h classifica-se como ciclomotor (Res. CONTRAN 996/2023) e exige ACC ou CNH A.'
    };
  }

  if (veiculo.tipo === 'autopropelido') {
    if (potencia <= 1000 && velMax <= 32 && largura <= 70 && entreEixos <= 130) {
      return {
        permitido: true,
        exigeHabilitacao: false,
        categoriaLegal: 'Equipamento de Mobilidade Individual Autopropelido (CONTRAN 996/2023, Art. 2º, III)',
        motivo: 'Dispensado de CNH/ACC (até 1.000W, até 32 km/h, largura ≤ 70cm e entre-eixos ≤ 130cm).'
      };
    }
    if (possuiCnhAcc) {
      return {
        permitido: true,
        exigeHabilitacao: true,
        categoriaLegal: 'Veículo Elétrico Leve com ACC/CNH A',
        motivo: 'Dimensões ou potência acima do limite de autopropelido isento, validado via ACC/CNH A.'
      };
    }
    return {
      permitido: false,
      exigeHabilitacao: true,
      categoriaLegal: 'Bloqueado — Fora dos Limites de Autopropelido Isento',
      motivo: 'Excede 1.000W, 32 km/h, 70cm de largura ou 130cm de entre-eixos sem possuir ACC/CNH A (Res. CONTRAN 996/2023).'
    };
  }

  if (potencia <= 1000 && velMax <= 32 && !temAcelerador) {
    return {
      permitido: true,
      exigeHabilitacao: false,
      categoriaLegal: 'Veículo Elétrico Leve Dispensado de CNH',
      motivo: 'Enquadrado nos parâmetros legais de dispensa de habilitação.'
    };
  }
  if (possuiCnhAcc) {
    return {
      permitido: true,
      exigeHabilitacao: true,
      categoriaLegal: 'Veículo Elétrico Leve (Condutor com ACC/CNH A)',
      motivo: 'Condutor possui ACC/CNH A válida.'
    };
  }
  return {
    permitido: false,
    exigeHabilitacao: true,
    categoriaLegal: 'Bloqueado — Exige ACC ou CNH A',
    motivo: 'Veículo exige habilitação ACC ou CNH categoria A conforme legislação brasileira.'
  };
}

const PONTOS_REFERENCIA = [
  { id: 'p1', nome: 'Praça João Pinheiro - Centro, Muriaé', x: 48, y: 50, lat: -21.1306, lng: -42.3663 },
  { id: 'p2', nome: 'Av. Juscelino Kubitschek - Centro, Muriaé', x: 54, y: 44, lat: -21.1282, lng: -42.3641 },
  { id: 'p3', nome: 'Rua Paschoal Bernardino - Centro, Muriaé', x: 44, y: 55, lat: -21.1325, lng: -42.3688 },
  { id: 'p4', nome: 'Av. Constantino Pinto - Armação, Muriaé', x: 62, y: 38, lat: -21.1245, lng: -42.3592 },
  { id: 'p5', nome: 'Rua Coronel Domiciano - Barra, Muriaé', x: 74, y: 30, lat: -21.1190, lng: -42.3510 },
  { id: 'p6', nome: 'Av. Vicente Alves - São Cristóvão, Muriaé', x: 28, y: 65, lat: -21.1398, lng: -42.3785 },
  { id: 'p7', nome: 'Rua José Máximo Ribeiro - Dornelas, Muriaé', x: 22, y: 34, lat: -21.1215, lng: -42.3820 },
  { id: 'p8', nome: 'Av. Monteiro de Castro - Barra, Muriaé', x: 80, y: 24, lat: -21.1155, lng: -42.3465 }
];

const INITIAL_DB = {
  config: {
    taxaBase: 5.50,
    precoPorKm: 2.20,
    adicionalPorKg: 0.45,
    adicionalDimensaoGrande: 2.50,
    adicionalHorarioPico: 1.15,
    multiplicadorDemanda: 1.0,
    valorMinimo: 7.50,
    comissaoPlataformaPct: 18,
    pesoMaximoKg: 15,
    cidades: [
      { id: 'c1', nome: 'Muriaé - MG', ativa: true, pedidos: 142 },
      { id: 'c2', nome: 'Cataguases - MG', ativa: false, pedidos: 0 },
      { id: 'c3', nome: 'Ubá - MG', ativa: false, pedidos: 0 }
    ]
  },
  clientes: [
    {
      id: 'cli-1',
      nome: 'Mariana Souza',
      cpf: '123.456.789-00',
      telefone: '(32) 99912-3456',
      email: 'mariana@email.com',
      saldoCarteira: 65.00,
      bloqueado: false,
      avaliacao: 4.9
    }
  ],
  entregadores: [
    {
      id: 'ent-1',
      nome: 'Lucas Oliveira',
      cpf: '321.654.987-00',
      telefone: '(32) 98844-1122',
      endereco: 'Rua Dr. Alves Pequeno, 120 - Centro, Muriaé',
      chavePix: '321.654.987-00',
      fotoPerfil: '',
      fotoVeiculo: '',
      veiculo: {
        tipo: 'bicicleta_eletrica',
        modelo: 'Oggi Big Wheel 8.3 E-Bike 350W',
        potenciaWatts: 350,
        velocidadeMax: 32,
        larguraCm: 68,
        entreEixosCm: 112,
        temAcelerador: false,
        possuiCnhAcc: false,
        equipamentosObrigatorios: true
      },
      validacaoLegal: {
        permitido: true,
        exigeHabilitacao: false,
        categoriaLegal: 'Bicicleta Elétrica — Dispensada de CNH (CONTRAN 996/2023, Art. 2º, II)',
        motivo: 'Enquadrada dentro do limite legal (até 1.000W, até 32 km/h, pedal assistido sem acelerador).'
      },
      statusAprovacao: 'aprovado',
      online: true,
      bloqueado: false,
      avaliacao: 4.95,
      totalEntregas: 38,
      saldoDisponivel: 184.60,
      posX: 50,
      posY: 48
    },
    {
      id: 'ent-2',
      nome: 'Rafael Mendes',
      cpf: '456.789.123-00',
      telefone: '(32) 98711-5566',
      endereco: 'Av. Monteiro de Castro, 410 - Barra, Muriaé',
      chavePix: 'rafael.entregas@pix.com',
      fotoPerfil: '',
      fotoVeiculo: '',
      veiculo: {
        tipo: 'autopropelido',
        modelo: 'Patinete Elétrico Foston S10 Ultra 800W',
        potenciaWatts: 800,
        velocidadeMax: 30,
        larguraCm: 62,
        entreEixosCm: 105,
        temAcelerador: true,
        possuiCnhAcc: false,
        equipamentosObrigatorios: true
      },
      validacaoLegal: {
        permitido: true,
        exigeHabilitacao: false,
        categoriaLegal: 'Equipamento de Mobilidade Individual Autopropelido (CONTRAN 996/2023, Art. 2º, III)',
        motivo: 'Dispensado de CNH/ACC (até 1.000W, até 32 km/h, largura ≤ 70cm e entre-eixos ≤ 130cm).'
      },
      statusAprovacao: 'pendente',
      online: false,
      bloqueado: false,
      avaliacao: 5.0,
      totalEntregas: 0,
      saldoDisponivel: 0,
      posX: 72,
      posY: 32
    }
  ],
  pedidos: [],
  saques: [],
  reclamacoes: [
    {
      id: 'rec-1',
      autor: 'Mariana Souza (Cliente)',
      assunto: 'Dúvida sobre transporte de caixa frágil',
      descricao: 'Gostaria de confirmar se o entregador utiliza bag térmica com divisória.',
      status: 'resolvido',
      data: 'Hoje, 10:15'
    }
  ]
};

function SignaturePad({ onSave, onClear }) {
  const canvasRef = useRef(null);
  const [drawing, setDrawing] = useState(false);
  const [hasStrokes, setHasStrokes] = useState(false);

  const getCoords = (e) => {
    const canvas = canvasRef.current;
    const rect = canvas.getBoundingClientRect();
    const clientX = e.touches ? e.touches[0].clientX : e.clientX;
    const clientY = e.touches ? e.touches[0].clientY : e.clientY;
    return {
      x: ((clientX - rect.left) / rect.width) * canvas.width,
      y: ((clientY - rect.top) / rect.height) * canvas.height
    };
  };

  const startDraw = (e) => {
    e.preventDefault();
    const ctx = canvasRef.current.getContext('2d');
    const { x, y } = getCoords(e);
    ctx.beginPath();
    ctx.moveTo(x, y);
    ctx.lineWidth = 3;
    ctx.lineCap = 'round';
    ctx.strokeStyle = '#10b981';
    setDrawing(true);
  };

  const draw = (e) => {
    if (!drawing) return;
    e.preventDefault();
    const ctx = canvasRef.current.getContext('2d');
    const { x, y } = getCoords(e);
    ctx.lineTo(x, y);
    ctx.stroke();
    setHasStrokes(true);
  };

  const endDraw = () => {
    if (!drawing) return;
    setDrawing(false);
    if (hasStrokes && canvasRef.current) {
      onSave(canvasRef.current.toDataURL('image/png'));
    }
  };

  const limpar = () => {
    const canvas = canvasRef.current;
    const ctx = canvas.getContext('2d');
    ctx.clearRect(0, 0, canvas.width, canvas.height);
    setHasStrokes(false);
    onClear();
  };

  return (
    <div className="space-y-2">
      <div className="flex items-center justify-between text-xs text-slate-400">
        <span>Assinatura do recebedor na tela:</span>
        <button
          type="button"
          onClick={limpar}
          className="text-rose-400 hover:text-rose-300 font-medium"
        >
          Limpar assinatura
        </button>
      </div>
      <canvas
        ref={canvasRef}
        width={340}
        height={130}
        onMouseDown={startDraw}
        onMouseMove={draw}
        onMouseUp={endDraw}
        onMouseLeave={endDraw}
        onTouchStart={startDraw}
        onTouchMove={draw}
        onTouchEnd={endDraw}
        className="w-full h-32 bg-slate-900 border-2 border-dashed border-slate-700 rounded-xl touch-none cursor-crosshair"
      />
    </div>
  );
}

function MapaUrbano({ retirada, destino, entregadoresOnline, pedidoAtivo, onSelecionarPonto }) {
  return (
    <div className="relative w-full h-56 bg-slate-900 rounded-2xl border border-slate-800 overflow-hidden select-none">
      <svg viewBox="0 0 100 100" preserveAspectRatio="none" className="w-full h-full">
        <rect width="100" height="100" fill="#0f172a" />
        <path
          d="M 10,95 Q 35,65 55,48 T 95,12"
          fill="none"
          stroke="#0e7490"
          strokeWidth="3.2"
          opacity="0.35"
        />
        <g stroke="#1e293b" strokeWidth="1.2">
          <line x1="0" y1="25" x2="100" y2="25" />
          <line x1="0" y1="50" x2="100" y2="50" />
          <line x1="0" y1="75" x2="100" y2="75" />
          <line x1="25" y1="0" x2="25" y2="100" />
          <line x1="50" y1="0" x2="50" y2="100" />
          <line x1="75" y1="0" x2="75" y2="100" />
          <line x1="15" y1="15" x2="85" y2="85" strokeDasharray="2,2" />
        </g>

        {retirada && destino && (
          <line
            x1={retirada.x}
            y1={retirada.y}
            x2={destino.x}
            y2={destino.y}
            stroke="#10b981"
            strokeWidth="2.2"
            strokeDasharray="3,2"
          />
        )}

        {PONTOS_REFERENCIA.map((pt) => (
          <g
            key={pt.id}
            onClick={() => onSelecionarPonto && onSelecionarPonto(pt)}
            className={onSelecionarPonto ? 'cursor-pointer' : ''}
          >
            <circle cx={pt.x} cy={pt.y} r="2.2" fill="#475569" />
          </g>
        ))}

        {entregadoresOnline.map((ent) => (
          <g key={ent.id}>
            <circle cx={ent.posX} cy={ent.posY} r="4.2" fill="#10b981" opacity="0.25" />
            <circle cx={ent.posX} cy={ent.posY} r="2.3" fill="#34d399" stroke="#022c22" strokeWidth="0.6" />
          </g>
        ))}

        {retirada && (
          <g>
            <circle cx={retirada.x} cy={retirada.y} r="3.4" fill="#38bdf8" stroke="#0f172a" strokeWidth="0.8" />
          </g>
        )}

        {destino && (
          <g>
            <circle cx={destino.x} cy={destino.y} r="3.4" fill="#f59e0b" stroke="#0f172a" strokeWidth="0.8" />
          </g>
        )}
      </svg>

      <div className="absolute top-2.5 left-2.5 right-2.5 flex items-center justify-between pointer-events-none">
        <span className="px-2.5 py-1 rounded-full bg-slate-950/85 border border-slate-800 text-[11px] font-medium text-emerald-400 flex items-center gap-1.5">
          <span className="w-2 h-2 rounded-full bg-emerald-400 animate-pulse" />
          {entregadoresOnline.length} elétrico(s) online
        </span>
        <span className="px-2.5 py-1 rounded-full bg-slate-950/85 border border-slate-800 text-[11px] text-slate-300">
          GPS Urbano Ativo
        </span>
      </div>

      <div className="absolute bottom-2 left-2.5 right-2.5 flex items-center gap-3 text-[10px] text-slate-300 bg-slate-950/80 px-2.5 py-1 rounded-lg border border-slate-800/80">
        <span className="flex items-center gap-1">
          <span className="w-2 h-2 rounded-full bg-sky-400" /> Coleta
        </span>
        <span className="flex items-center gap-1">
          <span className="w-2 h-2 rounded-full bg-amber-400" /> Entrega
        </span>
        <span className="flex items-center gap-1">
          <span className="w-2 h-2 rounded-full bg-emerald-400" /> Entregador
        </span>
        {pedidoAtivo && (
          <span className="ml-auto text-emerald-400 font-semibold">
            Rastreamento Ao Vivo
          </span>
        )}
      </div>
    </div>
  );
}

export default function EntregaEletrica() {
  const [ambiente, setAmbiente] = useState('cliente');
  const [db, setDb] = useState(() => {
    try {
      const saved = localStorage.getItem(STORAGE_KEY);
      return saved ? JSON.parse(saved) : INITIAL_DB;
    } catch {
      return INITIAL_DB;
    }
  });

  const [firebaseJsonInput, setFirebaseJsonInput] = useState(() => {
    return localStorage.getItem('entrega_eletrica_firebase_cfg') || '';
  });
  const [firebaseConectado, setFirebaseConectado] = useState(false);
  const firestoreRef = useRef(null);

  const atualizarDb = (updater) => {
    setDb((prev) => {
      const next = typeof updater === 'function' ? updater(prev) : updater;
      try {
        localStorage.setItem(STORAGE_KEY, JSON.stringify(next));
      } catch (e) {
        console.error('Erro ao salvar local:', e);
      }
      if (firestoreRef.current) {
        setDoc(doc(firestoreRef.current, 'plataforma', 'estado_global'), next).catch(() => {});
      }
      return next;
    });
  };

  useEffect(() => {
    if (!firebaseJsonInput.trim()) return;
    try {
      const cfg = JSON.parse(firebaseJsonInput);
      if (cfg.apiKey && cfg.projectId) {
        const app = getApps().length ? getApps()[0] : initializeApp(cfg);
        const fs = getFirestore(app);
        firestoreRef.current = fs;
        setFirebaseConectado(true);
        const unsub = onSnapshot(doc(fs, 'plataforma', 'estado_global'), (snap) => {
          if (snap.exists()) {
            const remoteData = snap.data();
            setDb(remoteData);
            localStorage.setItem(STORAGE_KEY, JSON.stringify(remoteData));
          }
        });
        return () => unsub();
      }
    } catch {
      setFirebaseConectado(false);
    }
  }, [firebaseJsonInput]);

  useEffect(() => {
    const timer = setInterval(() => {
      setDb((prev) => {
        const temAtivo = prev.pedidos.some((p) =>
          ['aceito', 'em_rota_coleta', 'coletado'].includes(p.status)
        );
        if (!temAtivo) return prev;

        const nextEntregadores = prev.entregadores.map((ent) => {
          const pedido = prev.pedidos.find(
            (p) =>
              p.entregadorId === ent.id &&
              ['aceito', 'em_rota_coleta', 'coletado'].includes(p.status)
          );
          if (!pedido) return ent;
          const alvo =
            pedido.status === 'coletado' ? pedido.destinoCoord : pedido.retiradaCoord;
          const dx = alvo.x - ent.posX;
          const dy = alvo.y - ent.posY;
          if (Math.abs(dx) < 1 && Math.abs(dy) < 1) return ent;
          return {
            ...ent,
            posX: Number((ent.posX + dx * 0.25).toFixed(2)),
            posY: Number((ent.posY + dy * 0.25).toFixed(2))
          };
        });

        return { ...prev, entregadores: nextEntregadores };
      });
    }, 3000);
    return () => clearInterval(timer);
  }, []);

  const [toast, setToast] = useState(null);
  const notificar = (msg, tipo = 'ok') => {
    setToast({ msg, tipo });
    setTimeout(() => setToast(null), 3600);
  };

  // ==================== ESTADO DO CLIENTE ====================
  const [clienteAtualId, setClienteAtualId] = useState('cli-1');
  const [modoCadastroCliente, setModoCadastroCliente] = useState(false);
  const [novoCliente, setNovoCliente] = useState({
    nome: '',
    cpf: '',
    telefone: '',
    email: ''
  });

  const clienteAtivo = useMemo(
    () => db.clientes.find((c) => c.id === clienteAtualId) || db.clientes[0],
    [db.clientes, clienteAtualId]
  );

  const [retiradaPontoId, setRetiradaPontoId] = useState('p1');
  const [destinoPontoId, setDestinoPontoId] = useState('p5');
  const [enderecoRetiradaTxt, setEnderecoRetiradaTxt] = useState(PONTOS_REFERENCIA[0].nome);
  const [enderecoDestinoTxt, setEnderecoDestinoTxt] = useState(PONTOS_REFERENCIA[4].nome);
  const [tipoObjeto, setTipoObjeto] = useState('documentos');
  const [pesoKg, setPesoKg] = useState('1.5');
  const [dimensaoPorte, setDimensaoPorte] = useState('pequeno');
  const [instrucoes, setInstrucoes] = useState('');
  const [agendamentoTipo, setAgendamentoTipo] = useState('imediata');
  const [dataAgendada, setDataAgendada] = useState('');
  const [metodoPagamento, setMetodoPagamento] = useState('pix');
  const [chatMensagem, setChatMensagem] = useState('');
  const [avaliacaoNota, setAvaliacaoNota] = useState(5);
  const [avaliacaoComentario, setAvaliacaoComentario] = useState('');
  const [modalRecargaCarteira, setModalRecargaCarteira] = useState(false);
  const [valorRecarga, setValorRecarga] = useState('50');

  const retiradaCoord = useMemo(
    () => PONTOS_REFERENCIA.find((p) => p.id === retiradaPontoId) || PONTOS_REFERENCIA[0],
    [retiradaPontoId]
  );
  const destinoCoord = useMemo(
    () => PONTOS_REFERENCIA.find((p) => p.id === destinoPontoId) || PONTOS_REFERENCIA[4],
    [destinoPontoId]
  );

  const entregadoresOnline = useMemo(
    () =>
      db.entregadores.filter(
        (e) => e.online && e.statusAprovacao === 'aprovado' && !e.bloqueado
      ),
    [db.entregadores]
  );

  const cotacao = useMemo(() => {
    const dx = destinoCoord.x - retiradaCoord.x;
    const dy = destinoCoord.y - retiradaCoord.y;
    const distKm = Math.max(0.8, Number((Math.hypot(dx, dy) * 0.14).toFixed(1)));
    const tempoMin = Math.max(6, Math.round(distKm * 3.4));
    const peso = Math.max(0.1, Number(pesoKg) || 0.5);

    let distEntregadorKm = 1.2;
    if (entregadoresOnline.length > 0) {
      const dists = entregadoresOnline.map((e) =>
        Math.hypot(e.posX - retiradaCoord.x, e.posY - retiradaCoord.y) * 0.14
      );
      distEntregadorKm = Number(Math.max(0.3, Math.min(...dists)).toFixed(1));
    }

    const horaAtual = new Date().getHours();
    const isPico = (horaAtual >= 11 && horaAtual <= 13) || (horaAtual >= 17 && horaAtual <= 19);
    const fatorHorario = isPico ? db.config.adicionalHorarioPico : 1.0;
    const fatorDemanda =
      entregadoresOnline.length <= 1
        ? Math.max(1.15, db.config.multiplicadorDemanda)
        : db.config.multiplicadorDemanda;

    const adicionalDim =
      dimensaoPorte === 'grande'
        ? db.config.adicionalDimensaoGrande
        : dimensaoPorte === 'medio'
        ? db.config.adicionalDimensaoGrande * 0.5
        : 0;

    const bruto =
      (db.config.taxaBase +
        distKm * db.config.precoPorKm +
        peso * db.config.adicionalPorKg +
        distEntregadorKm * 0.8 +
        adicionalDim) *
      fatorHorario *
      fatorDemanda;

    const total = Number(Math.max(db.config.valorMinimo, bruto).toFixed(2));
    const comissaoValor = Number(((total * db.config.comissaoPlataformaPct) / 100).toFixed(2));
    const liquidoEntregador = Number((total - comissaoValor).toFixed(2));

    return {
      distKm,
      tempoMin,
      distEntregadorKm,
      isPico,
      total,
      comissaoValor,
      liquidoEntregador
    };
  }, [
    retiradaCoord,
    destinoCoord,
    pesoKg,
    dimensaoPorte,
    entregadoresOnline,
    db.config
  ]);

  const usarGpsCliente = () => {
    if (!navigator.geolocation) {
      notificar('GPS não suportado neste navegador.', 'erro');
      return;
    }
    navigator.geolocation.getCurrentPosition(
      (pos) => {
        const { latitude, longitude } = pos.coords;
        setEnderecoRetiradaTxt(
          `Minha Localização GPS (${latitude.toFixed(4)}, ${longitude.toFixed(4)})`
        );
        notificar('Localização GPS capturada com sucesso!');
      },
      () => {
        setEnderecoRetiradaTxt('Praça João Pinheiro - Centro, Muriaé (GPS)');
        notificar('Localização urbana aproximada definida.');
      }
    );
  };

  const handleCadastrarCliente = (e) => {
    e.preventDefault();
    if (!novoCliente.nome.trim() || !novoCliente.email.trim()) {
      notificar('Preencha nome e e-mail.', 'erro');
      return;
    }
    if (!validarCPF(novoCliente.cpf)) {
      notificar('CPF inválido. Verifique os dígitos.', 'erro');
      return;
    }
    const criado = {
      id: 'cli-' + Date.now(),
      nome: novoCliente.nome.trim(),
      cpf: formatarCPF(novoCliente.cpf),
      telefone: formatarTelefone(novoCliente.telefone),
      email: novoCliente.email.trim(),
      saldoCarteira: 30.0,
      bloqueado: false,
      avaliacao: 5.0
    };
    atualizarDb((prev) => ({
      ...prev,
      clientes: [...prev.clientes, criado]
    }));
    setClienteAtualId(criado.id);
    setModoCadastroCliente(false);
    setNovoCliente({ nome: '', cpf: '', telefone: '', email: '' });
    notificar('Cadastro realizado! Você ganhou R$ 30,00 de bônus na Carteira.');
  };

  const solicitarEntrega = () => {
    if (!clienteAtivo || clienteAtivo.bloqueado) {
      notificar('Sua conta está bloqueada. Contate o suporte.', 'erro');
      return;
    }
    if (tipoObjeto === 'proibido') {
      notificar(
        'Objeto proibido pela política de segurança (inflamáveis, armas, valores em espécie ou ilícitos).',
        'erro'
      );
      return;
    }
    const peso = Number(pesoKg) || 0;
    if (peso <= 0 || peso > db.config.pesoMaximoKg) {
      notificar(`Peso deve ser entre 0,1 kg e ${db.config.pesoMaximoKg} kg.`, 'erro');
      return;
    }
    if (metodoPagamento === 'carteira' && clienteAtivo.saldoCarteira < cotacao.total) {
      notificar('Saldo insuficiente na carteira digital. Adicione saldo ou use PIX/Cartão.', 'erro');
      return;
    }

    const pinColeta = String(Math.floor(1000 + Math.random() * 9000));
    const pinEntrega = String(Math.floor(1000 + Math.random() * 9000));

    const novoPedido = {
      id: 'PED-' + Math.floor(10000 + Math.random() * 90000),
      clienteId: clienteAtivo.id,
      clienteNome: clienteAtivo.nome,
      entregadorId: null,
      entregadorNome: null,
      entregadorVeiculo: null,
      retiradaEndereco: enderecoRetiradaTxt,
      destinoEndereco: enderecoDestinoTxt,
      retiradaCoord,
      destinoCoord,
      tipoObjeto,
      pesoKg: peso,
      dimensaoPorte,
      instrucoes: instrucoes.trim(),
      agendamento: agendamentoTipo === 'agendada' && dataAgendada ? dataAgendada : 'Imediata',
      distanciaKm: cotacao.distKm,
      tempoEstimadoMin: cotacao.tempoMin,
      valorTotal: cotacao.total,
      comissaoPlataforma: cotacao.comissaoValor,
      valorEntregador: cotacao.liquidoEntregador,
      metodoPagamento,
      statusPagamento: metodoPagamento === 'pix' ? 'aguardando_pix' : 'pago',
      status: 'buscando_entregador',
      pinColeta,
      pinEntrega,
      assinaturaBase64: null,
      fotoComprovante: null,
      chat: [
        {
          autor: 'Sistema',
          texto: `Pedido criado. Código de retirada: ${pinColeta}. Informe ao entregador apenas na coleta.`,
          hora: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })
        }
      ],
      avaliadoCliente: false,
      avaliadoEntregador: false,
      criadoEm: new Date().toLocaleString('pt-BR')
    };

    atualizarDb((prev) => ({
      ...prev,
      clientes: prev.clientes.map((c) =>
        c.id === clienteAtivo.id && metodoPagamento === 'carteira'
          ? { ...c, saldoCarteira: Number((c.saldoCarteira - cotacao.total).toFixed(2)) }
          : c
      ),
      pedidos: [novoPedido, ...prev.pedidos]
    }));

    notificar('Solicitação enviada aos entregadores elétricos próximos!');
  };

  const confirmarPixPedido = (pedidoId) => {
    atualizarDb((prev) => ({
      ...prev,
      pedidos: prev.pedidos.map((p) =>
        p.id === pedidoId ? { ...p, statusPagamento: 'pago' } : p
      )
    }));
    notificar('Pagamento PIX confirmado!');
  };

  const enviarChat = (pedidoId, remetenteNome) => {
    if (!chatMensagem.trim()) return;
    const hora = new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
    atualizarDb((prev) => ({
      ...prev,
      pedidos: prev.pedidos.map((p) =>
        p.id === pedidoId
          ? {
              ...p,
              chat: [...p.chat, { autor: remetenteNome, texto: chatMensagem.trim(), hora }]
            }
          : p
      )
    }));
    setChatMensagem('');
  };

  // ==================== ESTADO DO ENTREGADOR ====================
  const [entregadorAtualId, setEntregadorAtualId] = useState('ent-1');
  const [modoCadastroEntregador, setModoCadastroEntregador] = useState(false);
  const [novoEntregador, setNovoEntregador] = useState({
    nome: '',
    cpf: '',
    telefone: '',
    endereco: '',
    chavePix: '',
    fotoPerfil: '',
    fotoVeiculo: '',
    tipo: 'bicicleta_eletrica',
    modelo: '',
    potenciaWatts: '350',
    velocidadeMax: '32',
    larguraCm: '65',
    entreEixosCm: '110',
    temAcelerador: false,
    possuiCnhAcc: false,
    equipamentosObrigatorios: true
  });

  const entregadorAtivo = useMemo(
    () => db.entregadores.find((e) => e.id === entregadorAtualId) || db.entregadores[0],
    [db.entregadores, entregadorAtualId]
  );

  const preValidacaoNovoVeiculo = useMemo(
    () => validarVeiculoContran996(novoEntregador),
    [novoEntregador]
  );

  const [pinColetaInput, setPinColetaInput] = useState('');
  const [pinEntregaInput, setPinEntregaInput] = useState('');
  const [assinaturaTemp, setAssinaturaTemp] = useState(null);
  const [fotoEntregaTemp, setFotoEntregaTemp] = useState(null);

  const handleUploadImagem = (e, callback) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => callback(reader.result);
    reader.readAsDataURL(file);
  };

  const handleCadastrarEntregador = (e) => {
    e.preventDefault();
    if (!novoEntregador.nome.trim() || !novoEntregador.modelo.trim() || !novoEntregador.chavePix.trim()) {
      notificar('Preencha nome, modelo do veículo e chave PIX.', 'erro');
      return;
    }
    if (!validarCPF(novoEntregador.cpf)) {
      notificar('CPF inválido.', 'erro');
      return;
    }
    const validacao = validarVeiculoContran996(novoEntregador);
    if (!validacao.permitido) {
      notificar(validacao.motivo, 'erro');
      return;
    }

    const criado = {
      id: 'ent-' + Date.now(),
      nome: novoEntregador.nome.trim(),
      cpf: formatarCPF(novoEntregador.cpf),
      telefone: formatarTelefone(novoEntregador.telefone),
      endereco: novoEntregador.endereco.trim() || 'Muriaé - MG',
      chavePix: novoEntregador.chavePix.trim(),
      fotoPerfil: novoEntregador.fotoPerfil,
      fotoVeiculo: novoEntregador.fotoVeiculo,
      veiculo: {
        tipo: novoEntregador.tipo,
        modelo: novoEntregador.modelo.trim(),
        potenciaWatts: Number(novoEntregador.potenciaWatts),
        velocidadeMax: Number(novoEntregador.velocidadeMax),
        larguraCm: Number(novoEntregador.larguraCm),
        entreEixosCm: Number(novoEntregador.entreEixosCm),
        temAcelerador: novoEntregador.temAcelerador,
        possuiCnhAcc: novoEntregador.possuiCnhAcc,
        equipamentosObrigatorios: novoEntregador.equipamentosObrigatorios
      },
      validacaoLegal: validacao,
      statusAprovacao: 'pendente',
      online: false,
      bloqueado: false,
      avaliacao: 5.0,
      totalEntregas: 0,
      saldoDisponivel: 0,
      posX: 46,
      posY: 52
    };

    atualizarDb((prev) => ({
      ...prev,
      entregadores: [...prev.entregadores, criado]
    }));
    setEntregadorAtualId(criado.id);
    setModoCadastroEntregador(false);
    notificar('Cadastro enviado! Aprove no Painel Admin para liberar o modo ONLINE.');
  };

  const alternarOnline = () => {
    if (!entregadorAtivo) return;
    if (entregadorAtivo.statusAprovacao !== 'aprovado') {
      notificar('Seu cadastro aguarda aprovação do Administrador.', 'erro');
      return;
    }
    if (entregadorAtivo.bloqueado) {
      notificar('Conta bloqueada pelo administrador.', 'erro');
      return;
    }
    atualizarDb((prev) => ({
      ...prev,
      entregadores: prev.entregadores.map((e) =>
        e.id === entregadorAtivo.id ? { ...e, online: !e.online } : e
      )
    }));
  };

  const aceitarPedido = (pedidoId) => {
    atualizarDb((prev) => ({
      ...prev,
      pedidos: prev.pedidos.map((p) =>
        p.id === pedidoId
          ? {
              ...p,
              status: 'aceito',
              entregadorId: entregadorAtivo.id,
              entregadorNome: entregadorAtivo.nome,
              entregadorVeiculo: entregadorAtivo.veiculo.modelo,
              chat: [
                ...p.chat,
                {
                  autor: 'Sistema',
                  texto: `${entregadorAtivo.nome} (${entregadorAtivo.veiculo.modelo}) aceitou a entrega e está a caminho da coleta.`,
                  hora: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })
                }
              ]
            }
          : p
      )
    }));
    notificar('Entrega aceita! Siga para o local de retirada.');
  };

  const confirmarRetiradaPedido = (pedido) => {
    if (pinColetaInput.trim() !== pedido.pinColeta) {
      notificar('Código PIN de retirada incorreto! Peça o código ao remetente.', 'erro');
      return;
    }
    atualizarDb((prev) => ({
      ...prev,
      pedidos: prev.pedidos.map((p) =>
        p.id === pedido.id
          ? {
              ...p,
              status: 'coletado',
              chat: [
                ...p.chat,
                {
                  autor: 'Sistema',
                  texto: 'Encomenda retirada com sucesso! Entregador em trânsito para o destino.',
                  hora: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })
                }
              ]
            }
          : p
      )
    }));
    setPinColetaInput('');
    notificar('Retirada confirmada! Siga para o endereço de destino.');
  };

  const confirmarEntregaFinal = (pedido) => {
    if (pinEntregaInput.trim() !== pedido.pinEntrega) {
      notificar('Código PIN de entrega incorreto! Solicite ao destinatário.', 'erro');
      return;
    }
    if (!assinaturaTemp && !fotoEntregaTemp) {
      notificar('Colete a assinatura na tela ou anexe foto comprovante da entrega.', 'erro');
      return;
    }

    atualizarDb((prev) => ({
      ...prev,
      pedidos: prev.pedidos.map((p) =>
        p.id === pedido.id
          ? {
              ...p,
              status: 'concluido',
              statusPagamento: 'pago',
              assinaturaBase64: assinaturaTemp,
              fotoComprovante: fotoEntregaTemp,
              chat: [
                ...p.chat,
                {
                  autor: 'Sistema',
                  texto: 'Entrega concluída e comprovada! Obrigado por usar o Entrega Elétrica.',
                  hora: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })
                }
              ]
            }
          : p
      ),
      entregadores: prev.entregadores.map((e) =>
        e.id === pedido.entregadorId
          ? {
              ...e,
              totalEntregas: e.totalEntregas + 1,
              saldoDisponivel: Number((e.saldoDisponivel + pedido.valorEntregador).toFixed(2))
            }
          : e
      )
    }));
    setPinEntregaInput('');
    setAssinaturaTemp(null);
    setFotoEntregaTemp(null);
    notificar(`Entrega concluída! +R$ ${pedido.valorEntregador.toFixed(2)} creditado.`);
  };

  const solicitarSaquePix = () => {
    if (!entregadorAtivo || entregadorAtivo.saldoDisponivel <= 0) {
      notificar('Sem saldo disponível para saque.', 'erro');
      return;
    }
    const valor = entregadorAtivo.saldoDisponivel;
    atualizarDb((prev) => ({
      ...prev,
      entregadores: prev.entregadores.map((e) =>
        e.id === entregadorAtivo.id ? { ...e, saldoDisponivel: 0 } : e
      ),
      saques: [
        {
          id: 'SAQ-' + Date.now(),
          entregadorId: entregadorAtivo.id,
          entregadorNome: entregadorAtivo.nome,
          chavePix: entregadorAtivo.chavePix,
          valor,
          status: 'pendente',
          data: new Date().toLocaleString('pt-BR')
        },
        ...prev.saques
      ]
    }));
    notificar(`Solicitação de saque PIX de R$ ${valor.toFixed(2)} enviada!`);
  };

  // ==================== MÉTRICAS DO ADMINISTRADOR ====================
  const [novaCidadeNome, setNovaCidadeNome] = useState('');
  const metricasAdmin = useMemo(() => {
    const concluidos = db.pedidos.filter((p) => p.status === 'concluido');
    const emAndamento = db.pedidos.filter((p) =>
      ['buscando_entregador', 'aceito', 'coletado'].includes(p.status)
    );
    const faturamentoBruto = concluidos.reduce((acc, p) => acc + p.valorTotal, 0);
    const comissaoTotal = concluidos.reduce((acc, p) => acc + p.comissaoPlataforma, 0);
    const repasseTotal = concluidos.reduce((acc, p) => acc + p.valorEntregador, 0);
    return {
      concluidos,
      emAndamento,
      faturamentoBruto,
      comissaoTotal,
      repasseTotal
    };
  }, [db.pedidos]);

  const pedidoAtivoCliente = db.pedidos.find(
    (p) =>
      p.clienteId === clienteAtivo?.id &&
      ['buscando_entregador', 'aceito', 'coletado'].includes(p.status)
  );
  const pedidoParaAvaliarCliente = db.pedidos.find(
    (p) => p.clienteId === clienteAtivo?.id && p.status === 'concluido' && !p.avaliadoCliente
  );
  const pedidoAtivoEntregador = db.pedidos.find(
    (p) =>
      p.entregadorId === entregadorAtivo?.id && ['aceito', 'coletado'].includes(p.status)
  );
  const pedidosDisponiveisRadar = db.pedidos.filter(
    (p) => p.status === 'buscando_entregador'
  );

  return (
    <div className="min-h-screen bg-slate-950 text-slate-100 pb-24">
      {toast && (
        <div
          className={`fixed top-4 left-4 right-4 z-50 p-3.5 rounded-2xl shadow-2xl border flex items-center gap-3 text-sm font-medium transition-all ${
            toast.tipo === 'erro'
              ? 'bg-rose-950/95 border-rose-700 text-rose-100'
              : 'bg-emerald-950/95 border-emerald-600 text-emerald-100'
          }`}
        >
          {toast.tipo === 'erro' ? (
            <ShieldAlert className="w-5 h-5 text-rose-400 shrink-0" />
          ) : (
            <CheckCircle2 className="w-5 h-5 text-emerald-400 shrink-0" />
          )}
          <span>{toast.msg}</span>
        </div>
      )}

      <header className="sticky top-0 z-30 bg-slate-950/90 backdrop-blur-md border-b border-slate-800 px-4 py-3">
        <div className="max-w-3xl mx-auto flex items-center justify-between">
          <div className="flex items-center gap-2.5">
            <div className="w-10 h-10 rounded-2xl bg-gradient-to-br from-emerald-400 to-cyan-500 flex items-center justify-center text-slate-950 shadow-lg shadow-emerald-500/20">
              <Zap className="w-6 h-6 fill-slate-950" />
            </div>
            <div>
              <h1 className="font-extrabold text-base tracking-tight text-white flex items-center gap-1.5">
                Entrega Elétrica
                <span className="text-[10px] px-2 py-0.5 rounded-full bg-emerald-500/15 text-emerald-400 border border-emerald-500/30 font-semibold">
                  CONTRAN 996
                </span>
              </h1>
              <p className="text-[11px] text-slate-400 flex items-center gap-1">
                <MapPin className="w-3 h-3 text-emerald-400" />
                {db.config.cidades.find((c) => c.ativa)?.nome || 'Muriaé - MG'}
                {firebaseConectado && (
                  <span className="ml-1 text-cyan-400 font-semibold">• Nuvem Ativa</span>
                )}
              </p>
            </div>
          </div>

          <div className="text-right">
            <span className="text-[10px] uppercase tracking-wider text-slate-400 block">
              Ambiente
            </span>
            <span className="text-xs font-bold text-emerald-400 capitalize">
              {ambiente === 'cliente'
                ? 'App Cliente'
                : ambiente === 'entregador'
                ? 'App Entregador'
                : 'Painel Admin'}
            </span>
          </div>
        </div>
      </header>

      <main className="max-w-3xl mx-auto px-4 pt-4 space-y-5">
        {ambiente === 'cliente' && (
          <>
            <div className="bg-slate-900/90 border border-slate-800 rounded-2xl p-3.5 flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-2.5">
                <div className="w-9 h-9 rounded-xl bg-sky-500/15 border border-sky-500/30 flex items-center justify-center text-sky-400">
                  <User className="w-5 h-5" />
                </div>
                <div>
                  <select
                    value={clienteAtualId}
                    onChange={(e) => setClienteAtualId(e.target.value)}
                    className="bg-transparent font-bold text-sm text-white focus:outline-none"
                  >
                    {db.clientes.map((c) => (
                      <option key={c.id} value={c.id} className="bg-slate-900">
                        {c.nome}
                      </option>
                    ))}
                  </select>
                  <p className="text-[11px] text-slate-400">
                    Carteira: R$ {clienteAtivo?.saldoCarteira.toFixed(2)} • ★{' '}
                    {clienteAtivo?.avaliacao.toFixed(1)}
                  </p>
                </div>
              </div>

              <div className="flex items-center gap-2">
                <button
                  onClick={() => setModalRecargaCarteira(!modalRecargaCarteira)}
                  className="px-3 py-1.5 rounded-xl bg-emerald-500/15 border border-emerald-500/30 text-emerald-400 text-xs font-semibold flex items-center gap-1"
                >
                  <Wallet className="w-3.5 h-3.5" /> + Saldo
                </button>
                <button
                  onClick={() => setModoCadastroCliente(!modoCadastroCliente)}
                  className="px-3 py-1.5 rounded-xl bg-slate-800 hover:bg-slate-700 text-xs font-semibold text-slate-200"
                >
                  {modoCadastroCliente ? 'Fechar' : '+ Novo Cliente'}
                </button>
              </div>
            </div>

            {modalRecargaCarteira && (
              <div className="bg-slate-900 border border-emerald-500/40 rounded-2xl p-4 space-y-3">
                <h3 className="text-sm font-bold text-emerald-400 flex items-center gap-2">
                  <Wallet className="w-4 h-4" /> Adicionar Saldo na Carteira Digital
                </h3>
                <div className="flex gap-2">
                  {['25', '50', '100'].map((v) => (
                    <button
                      key={v}
                      onClick={() => setValorRecarga(v)}
                      className={`flex-1 py-2 rounded-xl text-xs font-bold border ${
                        valorRecarga === v
                          ? 'bg-emerald-500 text-slate-950 border-emerald-400'
                          : 'bg-slate-950 border-slate-800 text-slate-300'
                      }`}
                    >
                      R$ {v},00
                    </button>
                  ))}
                </div>
                <button
                  onClick={() => {
                    const add = Number(valorRecarga) || 50;
                    atualizarDb((prev) => ({
                      ...prev,
                      clientes: prev.clientes.map((c) =>
                        c.id === clienteAtivo.id
                          ? { ...c, saldoCarteira: Number((c.saldoCarteira + add).toFixed(2)) }
                          : c
                      )
                    }));
                    setModalRecargaCarteira(false);
                    notificar(`R$ ${add.toFixed(2)} adicionados via PIX à sua Carteira!`);
                  }}
                  className="w-full py-2.5 rounded-xl bg-emerald-500 text-slate-950 font-bold text-sm"
                >
                  Confirmar Recarga PIX
                </button>
              </div>
            )}

            {modoCadastroCliente && (
              <form
                onSubmit={handleCadastrarCliente}
                className="bg-slate-900 border border-slate-800 rounded-2xl p-4 space-y-3"
              >
                <h2 className="font-bold text-sm text-white">Novo Cadastro de Cliente</h2>
                <input
                  type="text"
                  placeholder="Nome completo"
                  value={novoCliente.nome}
                  onChange={(e) => setNovoCliente({ ...novoCliente, nome: e.target.value })}
                  className="w-full bg-slate-950 border border-slate-800 rounded-xl px-3.5 py-2.5 text-sm"
                  required
                />
                <div className="grid grid-cols-2 gap-2.5">
                  <input
                    type="text"
                    placeholder="CPF (000.000.000-00)"
                    value={novoCliente.cpf}
                    onChange={(e) =>
                      setNovoCliente({ ...novoCliente, cpf: formatarCPF(e.target.value) })
                    }
                    className="w-full bg-slate-950 border border-slate-800 rounded-xl px-3.5 py-2.5 text-sm"
                    required
                  />
                  <input
                    type="tel"
                    placeholder="Telefone (32) 99999-9999"
                    value={novoCliente.telefone}
                    onChange={(e) =>
                      setNovoCliente({
                        ...novoCliente,
                        telefone: formatarTelefone(e.target.value)
                      })
                    }
                    className="w-full bg-slate-950 border border-slate-800 rounded-xl px-3.5 py-2.5 text-sm"
                    required
                  />
                </div>
                <input
                  type="email"
                  placeholder="E-mail"
                  value={novoCliente.email}
                  onChange={(e) => setNovoCliente({ ...novoCliente, email: e.target.value })}
                  className="w-full bg-slate-950 border border-slate-800 rounded-xl px-3.5 py-2.5 text-sm"
                  required
                />
                <button
                  type="submit"
                  className="w-full py-3 rounded-xl bg-emerald-500 text-slate-950 font-bold text-sm"
                >
                  Concluir Cadastro
                </button>
              </form>
            )}

            {pedidoParaAvaliarCliente && (
              <div className="bg-slate-900 border border-amber-500/40 rounded-2xl p-4 space-y-3">
                <div className="flex items-center justify-between">
                  <h3 className="font-bold text-sm text-amber-400 flex items-center gap-1.5">
                    <Star className="w-4 h-4 fill-amber-400" /> Avalie sua Entrega ({pedidoParaAvaliarCliente.id})
                  </h3>
                  <span className="text-xs text-slate-400">
                    {pedidoParaAvaliarCliente.entregadorNome}
                  </span>
                </div>
                {pedidoParaAvaliarCliente.assinaturaBase64 && (
                  <div className="bg-slate-950 p-2 rounded-xl border border-slate-800">
                    <p className="text-[10px] text-slate-400 mb-1">Assinatura coletada na entrega:</p>
                    <img
                      src={pedidoParaAvaliarCliente.assinaturaBase64}
                      alt="Assinatura"
                      className="h-14 mx-auto"
                    />
                  </div>
                )}
                <div className="flex justify-center gap-2">
                  {[1, 2, 3, 4, 5].map((n) => (
                    <button
                      key={n}
                      onClick={() => setAvaliacaoNota(n)}
                      className={`p-2 rounded-xl border ${
                        avaliacaoNota >= n
                          ? 'bg-amber-500/20 border-amber-400 text-amber-400'
                          : 'bg-slate-950 border-slate-800 text-slate-500'
                      }`}
                    >
                      <Star className="w-5 h-5 fill-current" />
                    </button>
                  ))}
                </div>
                <input
                  type="text"
                  placeholder="Deixe um comentário sobre o entregador..."
                  value={avaliacaoComentario}
                  onChange={(e) => setAvaliacaoComentario(e.target.value)}
                  className="w-full bg-slate-950 border border-slate-800 rounded-xl px-3 py-2 text-xs"
                />
                <button
                  onClick={() => {
                    atualizarDb((prev) => ({
                      ...prev,
                      pedidos: prev.pedidos.map((p) =>
                        p.id === pedidoParaAvaliarCliente.id
                          ? { ...p, avaliadoCliente: true }
                          : p
                      )
                    }));
                    setAvaliacaoComentario('');
                    notificar('Avaliação enviada! Obrigado.');
                  }}
                  className="w-full py-2.5 rounded-xl bg-amber-400 text-slate-950 font-bold text-xs"
                >
                  Enviar Avaliação
                </button>
              </div>
            )}

            {pedidoAtivoCliente ? (
              <div className="bg-slate-900 border border-emerald-500/40 rounded-2xl p-4 space-y-4">
                <div className="flex items-center justify-between">
                  <div>
                    <span className="text-xs text-slate-400 block">Pedido em Andamento</span>
                    <h2 className="text-lg font-extrabold text-white">{pedidoAtivoCliente.id}</h2>
                  </div>
                  <span className="px-3 py-1 rounded-full bg-emerald-500/20 border border-emerald-500/40 text-emerald-300 text-xs font-bold uppercase">
                    {pedidoAtivoCliente.status === 'buscando_entregador'
                      ? 'Buscando Entregador...'
                      : pedidoAtivoCliente.status === 'aceito'
                      ? 'Indo Retirar'
                      : 'Em Rota de Entrega'}
                  </span>
                </div>

                <MapaUrbano
                  retirada={pedidoAtivoCliente.retiradaCoord}
                  destino={pedidoAtivoCliente.destinoCoord}
                  entregadoresOnline={entregadoresOnline}
                  pedidoAtivo={pedidoAtivoCliente}
                />

                {pedidoAtivoCliente.metodoPagamento === 'pix' &&
                  pedidoAtivoCliente.statusPagamento === 'aguardando_pix' && (
                    <div className="bg-slate-950 border border-cyan-500/40 rounded-xl p-3.5 space-y-2.5">
                      <div className="flex items-center justify-between">
                        <span className="text-xs font-bold text-cyan-400 flex items-center gap-1.5">
                          <QrCode className="w-4 h-4" /> Pagamento PIX Instantâneo
                        </span>
                        <span className="text-sm font-extrabold text-white">
                          R$ {pedidoAtivoCliente.valorTotal.toFixed(2)}
                        </span>
                      </div>
                      <p className="text-[11px] text-slate-400 break-all bg-slate-900 p-2 rounded-lg font-mono">
                        00020126580014BR.GOV.BCB.PIX0136entregaeletrica@pagamentos.com.br5204000053039865802BR
                      </p>
                      <button
                        onClick={() => confirmarPixPedido(pedidoAtivoCliente.id)}
                        className="w-full py-2 rounded-xl bg-cyan-400 text-slate-950 font-bold text-xs"
                      >
                        Simular Confirmação de Pagamento PIX
                      </button>
                    </div>
                  )}

                <div className="grid grid-cols-2 gap-3">
                  <div className="bg-slate-950 border border-sky-500/30 rounded-xl p-3 text-center">
                    <span className="text-[10px] uppercase text-sky-400 font-bold block">
                      PIN de Retirada
                    </span>
                    <span className="text-2xl font-black tracking-widest text-white">
                      {pedidoAtivoCliente.pinColeta}
                    </span>
                  </div>
                  <div className="bg-slate-950 border border-amber-500/30 rounded-xl p-3 text-center">
                    <span className="text-[10px] uppercase text-amber-400 font-bold block">
                      PIN de Recebimento
                    </span>
                    <span className="text-2xl font-black tracking-widest text-white">
                      {pedidoAtivoCliente.pinEntrega}
                    </span>
                  </div>
                </div>

                {pedidoAtivoCliente.entregadorNome && (
                  <div className="bg-slate-950 border border-slate-800 rounded-xl p-3 flex items-center justify-between">
                    <div className="flex items-center gap-2.5">
                      <div className="w-10 h-10 rounded-full bg-emerald-500/20 flex items-center justify-center text-emerald-400 font-bold">
                        <Bike className="w-5 h-5" />
                      </div>
                      <div>
                        <p className="text-sm font-bold text-white">
                          {pedidoAtivoCliente.entregadorNome}
                        </p>
                        <p className="text-xs text-slate-400">
                          {pedidoAtivoCliente.entregadorVeiculo}
                        </p>
                      </div>
                    </div>
                    <span className="text-xs font-bold text-amber-400">★ 4.95</span>
                  </div>
                )}

                <div className="bg-slate-950 border border-slate-800 rounded-xl p-3 space-y-2">
                  <p className="text-xs font-bold text-slate-300 flex items-center gap-1.5">
                    <MessageSquare className="w-3.5 h-3.5 text-emerald-400" /> Chat da Entrega
                  </p>
                  <div className="max-h-32 overflow-y-auto space-y-1.5 text-xs">
                    {pedidoAtivoCliente.chat.map((m, idx) => (
                      <div key={idx} className="bg-slate-900/90 px-2.5 py-1.5 rounded-lg">
                        <span className="font-bold text-emerald-400">{m.autor}: </span>
                        <span className="text-slate-200">{m.texto}</span>
                        <span className="text-[10px] text-slate-500 ml-2">{m.hora}</span>
                      </div>
                    ))}
                  </div>
                  <div className="flex gap-2">
                    <input
                      type="text"
                      placeholder="Enviar mensagem ao entregador..."
                      value={chatMensagem}
                      onChange={(e) => setChatMensagem(e.target.value)}
                      className="flex-1 bg-slate-900 border border-slate-800 rounded-xl px-3 py-2 text-xs"
                    />
                    <button
                      onClick={() => enviarChat(pedidoAtivoCliente.id, clienteAtivo.nome)}
                      className="px-3.5 py-2 rounded-xl bg-emerald-500 text-slate-950 font-bold"
                    >
                      <Send className="w-4 h-4" />
                    </button>
                  </div>
                </div>
              </div>
            ) : (
              <div className="space-y-4">
                <MapaUrbano
                  retirada={retiradaCoord}
                  destino={destinoCoord}
                  entregadoresOnline={entregadoresOnline}
                />

                <div className="bg-slate-900 border border-slate-800 rounded-2xl p-4 space-y-3.5">
                  <div className="flex items-center justify-between">
                    <h2 className="font-bold text-sm text-white">Nova Entrega Elétrica</h2>
                    <button
                      type="button"
                      onClick={usarGpsCliente}
                      className="text-xs text-sky-400 font-semibold flex items-center gap-1"
                    >
                      <Navigation className="w-3.5 h-3.5" /> Usar GPS Atual
                    </button>
                  </div>

                  <div className="space-y-1.5">
                    <label className="text-[11px] font-semibold text-sky-400 uppercase">
                      Ponto de Retirada
                    </label>
                    <select
                      value={retiradaPontoId}
                      onChange={(e) => {
                        setRetiradaPontoId(e.target.value);
                        const pt = PONTOS_REFERENCIA.find((p) => p.id === e.target.value);
                        if (pt) setEnderecoRetiradaTxt(pt.nome);
                      }}
                      className="w-full bg-slate-950 border border-slate-800 rounded-xl px-3 py-2 text-xs text-slate-300"
                    >
                      {PONTOS_REFERENCIA.map((p) => (
                        <option key={p.id} value={p.id}>
                          {p.nome}
                        </option>
                      ))}
                    </select>
                    <input
                      type="text"
                      value={enderecoRetiradaTxt}
                      onChange={(e) => setEnderecoRetiradaTxt(e.target.value)}
                      placeholder="Complemento / número da retirada"
                      className="w-full bg-slate-950 border border-slate-800 rounded-xl px-3 py-2 text-sm"
                    />
                  </div>

                  <div className="space-y-1.5">
                    <label className="text-[11px] font-semibold text-amber-400 uppercase">
                      Ponto de Destino
                    </label>
                    <select
                      value={destinoPontoId}
                      onChange={(e) => {
                        setDestinoPontoId(e.target.value);
                        const pt = PONTOS_REFERENCIA.find((p) => p.id === e.target.value);
                        if (pt) setEnderecoDestinoTxt(pt.nome);
                      }}
                      className="w-full bg-slate-950 border border-slate-800 rounded-xl px-3 py-2 text-xs text-slate-300"
                    >
                      {PONTOS_REFERENCIA.map((p) => (
                        <option key={p.id} value={p.id}>
                          {p.nome}
                        </option>
                      ))}
                    </select>
                    <input
                      type="text"
                      value={enderecoDestinoTxt}
                      onChange={(e) => setEnderecoDestinoTxt(e.target.value)}
                      placeholder="Complemento / destinatário"
                      className="w-full bg-slate-950 border border-slate-800 rounded-xl px-3 py-2 text-sm"
                    />
                  </div>

                  <div className="grid grid-cols-2 gap-2.5">
                    <div>
                      <label className="text-[11px] text-slate-400 block mb-1">
                        Tipo de Objeto
                      </label>
                      <select
                        value={tipoObjeto}
                        onChange={(e) => setTipoObjeto(e.target.value)}
                        className="w-full bg-slate-950 border border-slate-800 rounded-xl px-3 py-2.5 text-xs"
                      >
                        <option value="documentos">Documentos / Chaves</option>
                        <option value="encomenda">Encomenda E-commerce</option>
                        <option value="compras">Compras / Mercado</option>
                        <option value="alimentos">Alimentos / Delivery</option>
                        <option value="eletronicos">Pequenos Eletrônicos</option>
                        <option value="proibido">⚠️ Inflamáveis / Armas / Valores</option>
                      </select>
                    </div>
                    <div>
                      <label className="text-[11px] text-slate-400 block mb-1">
                        Peso Aprox. (máx {db.config.pesoMaximoKg} kg)
                      </label>
                      <input
                        type="number"
                        step="0.5"
                        min="0.1"
                        max={db.config.pesoMaximoKg}
                        value={pesoKg}
                        onChange={(e) => setPesoKg(e.target.value)}
                        className="w-full bg-slate-950 border border-slate-800 rounded-xl px-3 py-2 text-sm"
                      />
                    </div>
                  </div>

                  <div className="grid grid-cols-2 gap-2.5">
                    <div>
                      <label className="text-[11px] text-slate-400 block mb-1">
                        Dimensões / Porte
                      </label>
                      <select
                        value={dimensaoPorte}
                        onChange={(e) => setDimensaoPorte(e.target.value)}
                        className="w-full bg-slate-950 border border-slate-800 rounded-xl px-3 py-2.5 text-xs"
                      >
                        <option value="pequeno">Pequeno (até 30x20x15 cm)</option>
                        <option value="medio">Médio (até 45x35x30 cm)</option>
                        <option value="grande">Grande Mochila (até 55x40x40 cm)</option>
                      </select>
                    </div>
                    <div>
                      <label className="text-[11px] text-slate-400 block mb-1">
                        Modalidade
                      </label>
                      <select
                        value={agendamentoTipo}
                        onChange={(e) => setAgendamentoTipo(e.target.value)}
                        className="w-full bg-slate-950 border border-slate-800 rounded-xl px-3 py-2.5 text-xs"
                      >
                        <option value="imediata">Entrega Imediata</option>
                        <option value="agendada">Agendar Horário</option>
                      </select>
                    </div>
                  </div>

                  {agendamentoTipo === 'agendada' && (
                    <input
                      type="datetime-local"
                      value={dataAgendada}
                      onChange={(e) => setDataAgendada(e.target.value)}
                      className="w-full bg-slate-950 border border-slate-800 rounded-xl px-3 py-2 text-xs"
                    />
                  )}

                  <input
                    type="text"
                    placeholder="Instruções para o entregador (ex: portaria, falar com João)..."
                    value={instrucoes}
                    onChange={(e) => setInstrucoes(e.target.value)}
                    className="w-full bg-slate-950 border border-slate-800 rounded-xl px-3 py-2 text-xs"
                  />

                  <div>
                    <label className="text-[11px] text-slate-400 block mb-1.5">
                      Forma de Pagamento
                    </label>
                    <div className="grid grid-cols-4 gap-1.5">
                      {[
                        { id: 'pix', label: 'PIX', icon: QrCode },
                        { id: 'credito', label: 'Crédito', icon: CreditCard },
                        { id: 'debito', label: 'Débito', icon: CreditCard },
                        { id: 'carteira', label: 'Carteira', icon: Wallet }
                      ].map((pg) => {
                        const Icon = pg.icon;
                        return (
                          <button
                            key={pg.id}
                            type="button"
                            onClick={() => setMetodoPagamento(pg.id)}
                            className={`py-2 px-1 rounded-xl border text-[11px] font-bold flex flex-col items-center gap-1 ${
                              metodoPagamento === pg.id
                                ? 'bg-emerald-500/20 border-emerald-400 text-emerald-300'
                                : 'bg-slate-950 border-slate-800 text-slate-400'
                            }`}
                          >
                            <Icon className="w-4 h-4" />
                            {pg.label}
                          </button>
                        );
                      })}
                    </div>
                  </div>

                  <div className="bg-slate-950 border border-emerald-500/30 rounded-2xl p-3.5 flex items-center justify-between">
                    <div>
                      <div className="flex items-center gap-2 text-xs text-slate-300">
                        <span className="font-bold text-white">{cotacao.distKm} km</span>
                        <span>•</span>
                        <span>~{cotacao.tempoMin} min</span>
                        {cotacao.isPico && (
                          <span className="px-1.5 py-0.5 rounded bg-amber-500/20 text-amber-300 text-[10px] font-bold">
                            Horário Pico
                          </span>
                        )}
                      </div>
                      <p className="text-[11px] text-slate-400 mt-0.5">
                        Entregador mais próximo a ~{cotacao.distEntregadorKm} km
                      </p>
                    </div>
                    <div className="text-right">
                      <span className="text-[10px] text-slate-400 block">Total Estimado</span>
                      <span className="text-2xl font-black text-emerald-400">
                        R$ {cotacao.total.toFixed(2)}
                      </span>
                    </div>
                  </div>

                  <button
                    type="button"
                    onClick={solicitarEntrega}
                    className="w-full py-3.5 rounded-2xl bg-gradient-to-r from-emerald-400 to-cyan-400 text-slate-950 font-black text-sm shadow-lg shadow-emerald-500/20 active:scale-[0.99] transition"
                  >
                    Confirmar e Chamar Entregador Elétrico
                  </button>
                </div>
              </div>
            )}
          </>
        )}

        {ambiente === 'entregador' && (
          <>
            <div className="bg-slate-900 border border-slate-800 rounded-2xl p-4 space-y-3">
              <div className="flex items-center justify-between gap-2">
                <div className="flex items-center gap-2.5">
                  <div className="w-11 h-11 rounded-2xl bg-emerald-500/15 border border-emerald-500/30 flex items-center justify-center text-emerald-400 overflow-hidden">
                    {entregadorAtivo?.fotoPerfil ? (
                      <img
                        src={entregadorAtivo.fotoPerfil}
                        alt="Perfil"
                        className="w-full h-full object-cover"
                      />
                    ) : (
                      <Bike className="w-6 h-6" />
                    )}
                  </div>
                  <div>
                    <select
                      value={entregadorAtualId}
                      onChange={(e) => setEntregadorAtualId(e.target.value)}
                      className="bg-transparent font-bold text-sm text-white focus:outline-none"
                    >
                      {db.entregadores.map((e) => (
                        <option key={e.id} value={e.id} className="bg-slate-900">
                          {e.nome} ({e.statusAprovacao})
                        </option>
                      ))}
                    </select>
                    <p className="text-[11px] text-slate-400">
                      {entregadorAtivo?.veiculo.modelo}
                    </p>
                  </div>
                </div>

                <button
                  onClick={() => setModoCadastroEntregador(!modoCadastroEntregador)}
                  className="px-3 py-1.5 rounded-xl bg-slate-800 text-xs font-semibold text-slate-200"
                >
                  {modoCadastroEntregador ? 'Voltar' : '+ Novo Entregador'}
                </button>
              </div>

              {entregadorAtivo && (
                <div className="bg-slate-950 border border-slate-800 rounded-xl p-2.5 text-[11px] flex items-center justify-between gap-2">
                  <span className="text-emerald-400 font-semibold flex items-center gap-1.5">
                    <ShieldCheck className="w-4 h-4 shrink-0" />
                    {entregadorAtivo.validacaoLegal.categoriaLegal}
                  </span>
                  <span
                    className={`px-2 py-0.5 rounded-full font-bold uppercase text-[10px] ${
                      entregadorAtivo.statusAprovacao === 'aprovado'
                        ? 'bg-emerald-500/20 text-emerald-300'
                        : 'bg-amber-500/20 text-amber-300'
                    }`}
                  >
                    {entregadorAtivo.statusAprovacao}
                  </span>
                </div>
              )}

              {!modoCadastroEntregador && entregadorAtivo && (
                <button
                  onClick={alternarOnline}
                  className={`w-full py-3.5 rounded-2xl font-black text-sm flex items-center justify-center gap-2 transition ${
                    entregadorAtivo.online
                      ? 'bg-emerald-500 text-slate-950 shadow-lg shadow-emerald-500/25'
                      : 'bg-slate-800 text-slate-300 border border-slate-700'
                  }`}
                >
                  <Power className="w-5 h-5" />
                  {entregadorAtivo.online
                    ? 'VOCÊ ESTÁ ONLINE — RECEBENDO ENTREGAS'
                    : 'VOCÊ ESTÁ OFFLINE — TOCAR PARA INICIAR'}
                </button>
              )}
            </div>

            {modoCadastroEntregador ? (
              <form
                onSubmit={handleCadastrarEntregador}
                className="bg-slate-900 border border-slate-800 rounded-2xl p-4 space-y-3"
              >
                <h2 className="font-bold text-base text-white">
                  Cadastro de Entregador Independente
                </h2>

                <input
                  type="text"
                  placeholder="Nome completo"
                  value={novoEntregador.nome}
                  onChange={(e) => setNovoEntregador({ ...novoEntregador, nome: e.target.value })}
                  className="w-full bg-slate-950 border border-slate-800 rounded-xl px-3.5 py-2.5 text-sm"
                  required
                />

                <div className="grid grid-cols-2 gap-2.5">
                  <input
                    type="text"
                    placeholder="CPF"
                    value={novoEntregador.cpf}
                    onChange={(e) =>
                      setNovoEntregador({ ...novoEntregador, cpf: formatarCPF(e.target.value) })
                    }
                    className="w-full bg-slate-950 border border-slate-800 rounded-xl px-3.5 py-2.5 text-sm"
                    required
                  />
                  <input
                    type="tel"
                    placeholder="Telefone / WhatsApp"
                    value={novoEntregador.telefone}
                    onChange={(e) =>
                      setNovoEntregador({
                        ...novoEntregador,
                        telefone: formatarTelefone(e.target.value)
                      })
                    }
                    className="w-full bg-slate-950 border border-slate-800 rounded-xl px-3.5 py-2.5 text-sm"
                    required
                  />
                </div>

                <input
                  type="text"
                  placeholder="Endereço residencial completo"
                  value={novoEntregador.endereco}
                  onChange={(e) =>
                    setNovoEntregador({ ...novoEntregador, endereco: e.target.value })
                  }
                  className="w-full bg-slate-950 border border-slate-800 rounded-xl px-3.5 py-2.5 text-sm"
                  required
                />

                <input
                  type="text"
                  placeholder="Chave PIX ou Dados Bancários para repasse"
                  value={novoEntregador.chavePix}
                  onChange={(e) =>
                    setNovoEntregador({ ...novoEntregador, chavePix: e.target.value })
                  }
                  className="w-full bg-slate-950 border border-slate-800 rounded-xl px-3.5 py-2.5 text-sm"
                  required
                />

                <div className="grid grid-cols-2 gap-2.5">
                  <label className="bg-slate-950 border border-slate-800 rounded-xl p-3 text-center cursor-pointer text-xs text-slate-300 flex flex-col items-center gap-1">
                    <Camera className="w-4 h-4 text-emerald-400" />
                    <span>{novoEntregador.fotoPerfil ? 'Foto Perfil OK ✓' : 'Foto de Perfil'}</span>
                    <input
                      type="file"
                      accept="image/*"
                      className="hidden"
                      onChange={(e) =>
                        handleUploadImagem(e, (url) =>
                          setNovoEntregador({ ...novoEntregador, fotoPerfil: url })
                        )
                      }
                    />
                  </label>
                  <label className="bg-slate-950 border border-slate-800 rounded-xl p-3 text-center cursor-pointer text-xs text-slate-300 flex flex-col items-center gap-1">
                    <Upload className="w-4 h-4 text-cyan-400" />
                    <span>
                      {novoEntregador.fotoVeiculo ? 'Foto Veículo OK ✓' : 'Foto do Veículo'}
                    </span>
                    <input
                      type="file"
                      accept="image/*"
                      className="hidden"
                      onChange={(e) =>
                        handleUploadImagem(e, (url) =>
                          setNovoEntregador({ ...novoEntregador, fotoVeiculo: url })
                        )
                      }
                    />
                  </label>
                </div>

                <div className="bg-slate-950 border border-slate-800 rounded-xl p-3 space-y-2.5">
                  <p className="text-xs font-bold text-emerald-400">
                    Classificação Legal do Veículo (Resolução CONTRAN nº 996/2023)
                  </p>

                  <select
                    value={novoEntregador.tipo}
                    onChange={(e) => setNovoEntregador({ ...novoEntregador, tipo: e.target.value })}
                    className="w-full bg-slate-900 border border-slate-800 rounded-xl px-3 py-2 text-xs"
                  >
                    <option value="bicicleta_eletrica">Bicicleta Elétrica (Pedal Assistido)</option>
                    <option value="autopropelido">
                      Equipamento Autopropelido (Patinete / Monociclo)
                    </option>
                    <option value="bicicleta_convencional">Bicicleta Convencional</option>
                    <option value="outro_eletrico">Outro Veículo Elétrico Leve</option>
                  </select>

                  <input
                    type="text"
                    placeholder="Marca e Modelo (ex: Oggi 8.3 350W, Patinete Foston S10)"
                    value={novoEntregador.modelo}
                    onChange={(e) =>
                      setNovoEntregador({ ...novoEntregador, modelo: e.target.value })
                    }
                    className="w-full bg-slate-900 border border-slate-800 rounded-xl px-3 py-2 text-xs"
                    required
                  />

                  <div className="grid grid-cols-2 gap-2">
                    <div>
                      <label className="text-[10px] text-slate-400">Potência Nominal (Watts)</label>
                      <input
                        type="number"
                        value={novoEntregador.potenciaWatts}
                        onChange={(e) =>
                          setNovoEntregador({ ...novoEntregador, potenciaWatts: e.target.value })
                        }
                        className="w-full bg-slate-900 border border-slate-800 rounded-lg px-2.5 py-1.5 text-xs"
                      />
                    </div>
                    <div>
                      <label className="text-[10px] text-slate-400">Velocidade Máx. (km/h)</label>
                      <input
                        type="number"
                        value={novoEntregador.velocidadeMax}
                        onChange={(e) =>
                          setNovoEntregador({ ...novoEntregador, velocidadeMax: e.target.value })
                        }
                        className="w-full bg-slate-900 border border-slate-800 rounded-lg px-2.5 py-1.5 text-xs"
                      />
                    </div>
                  </div>

                  {novoEntregador.tipo === 'autopropelido' && (
                    <div className="grid grid-cols-2 gap-2">
                      <div>
                        <label className="text-[10px] text-slate-400">Largura (cm - máx 70)</label>
                        <input
                          type="number"
                          value={novoEntregador.larguraCm}
                          onChange={(e) =>
                            setNovoEntregador({ ...novoEntregador, larguraCm: e.target.value })
                          }
                          className="w-full bg-slate-900 border border-slate-800 rounded-lg px-2.5 py-1.5 text-xs"
                        />
                      </div>
                      <div>
                        <label className="text-[10px] text-slate-400">
                          Entre-eixos (cm - máx 130)
                        </label>
                        <input
                          type="number"
                          value={novoEntregador.entreEixosCm}
                          onChange={(e) =>
                            setNovoEntregador({ ...novoEntregador, entreEixosCm: e.target.value })
                          }
                          className="w-full bg-slate-900 border border-slate-800 rounded-lg px-2.5 py-1.5 text-xs"
                        />
                      </div>
                    </div>
                  )}

                  <div className="space-y-1.5 text-xs text-slate-300 pt-1">
                    <label className="flex items-center gap-2">
                      <input
                        type="checkbox"
                        checked={novoEntregador.temAcelerador}
                        onChange={(e) =>
                          setNovoEntregador({
                            ...novoEntregador,
                            temAcelerador: e.target.checked
                          })
                        }
                      />
                      Possui acelerador manual (funciona sem pedalar)
                    </label>
                    <label className="flex items-center gap-2">
                      <input
                        type="checkbox"
                        checked={novoEntregador.possuiCnhAcc}
                        onChange={(e) =>
                          setNovoEntregador({
                            ...novoEntregador,
                            possuiCnhAcc: e.target.checked
                          })
                        }
                      />
                      Possuo ACC ou CNH Categoria A válida
                    </label>
                    <label className="flex items-center gap-2">
                      <input
                        type="checkbox"
                        checked={novoEntregador.equipamentosObrigatorios}
                        onChange={(e) =>
                          setNovoEntregador({
                            ...novoEntregador,
                            equipamentosObrigatorios: e.target.checked
                          })
                        }
                      />
                      Declaro possuir campainha, sinalização noturna, espelho e indicador de
                      velocidade
                    </label>
                  </div>

                  <div
                    className={`p-2.5 rounded-xl border text-xs ${
                      preValidacaoNovoVeiculo.permitido
                        ? 'bg-emerald-950/60 border-emerald-600/50 text-emerald-200'
                        : 'bg-rose-950/60 border-rose-600/50 text-rose-200'
                    }`}
                  >
                    <p className="font-bold">{preValidacaoNovoVeiculo.categoriaLegal}</p>
                    <p className="text-[11px] opacity-90 mt-0.5">
                      {preValidacaoNovoVeiculo.motivo}
                    </p>
                  </div>
                </div>

                <button
                  type="submit"
                  disabled={!preValidacaoNovoVeiculo.permitido}
                  className="w-full py-3 rounded-xl bg-emerald-500 disabled:bg-slate-800 disabled:text-slate-500 text-slate-950 font-bold text-sm"
                >
                  Enviar Cadastro para Homologação
                </button>
              </form>
            ) : (
              <>
                {pedidoAtivoEntregador ? (
                  <div className="bg-slate-900 border border-emerald-500/50 rounded-2xl p-4 space-y-4">
                    <div className="flex items-center justify-between">
                      <div>
                        <span className="text-xs text-emerald-400 font-bold">
                          CORRIDA EM ANDAMENTO • {pedidoAtivoEntregador.id}
                        </span>
                        <h3 className="text-base font-extrabold text-white">
                          Ganho Líquido: R$ {pedidoAtivoEntregador.valorEntregador.toFixed(2)}
                        </h3>
                      </div>
                      <a
                        href={`https://www.google.com/maps/dir/?api=1&destination=${encodeURIComponent(
                          pedidoAtivoEntregador.status === 'aceito'
                            ? pedidoAtivoEntregador.retiradaEndereco
                            : pedidoAtivoEntregador.destinoEndereco
                        )}`}
                        target="_blank"
                        rel="noreferrer"
                        className="px-3 py-2 rounded-xl bg-sky-500 text-slate-950 font-bold text-xs flex items-center gap-1"
                      >
                        <Navigation className="w-3.5 h-3.5" /> Abrir GPS
                      </a>
                    </div>

                    <div className="bg-slate-950 rounded-xl p-3 space-y-2 text-xs">
                      <p>
                        <span className="text-sky-400 font-bold">1. Retirada: </span>
                        {pedidoAtivoEntregador.retiradaEndereco}
                      </p>
                      <p>
                        <span className="text-amber-400 font-bold">2. Destino: </span>
                        {pedidoAtivoEntregador.destinoEndereco}
                      </p>
                      <p className="text-slate-400">
                        Objeto: {pedidoAtivoEntregador.tipoObjeto} ({pedidoAtivoEntregador.pesoKg}{' '}
                        kg) • {pedidoAtivoEntregador.instrucoes || 'Sem observações'}
                      </p>
                    </div>

                    {pedidoAtivoEntregador.status === 'aceito' ? (
                      <div className="bg-slate-950 border border-sky-500/40 rounded-xl p-3.5 space-y-2.5">
                        <label className="text-xs font-bold text-sky-400 block">
                          Digite o PIN de 4 dígitos informado pelo remetente na coleta:
                        </label>
                        <div className="flex gap-2">
                          <input
                            type="text"
                            maxLength={4}
                            placeholder="0000"
                            value={pinColetaInput}
                            onChange={(e) => setPinColetaInput(e.target.value)}
                            className="flex-1 bg-slate-900 border border-slate-700 rounded-xl px-3 py-2 text-center text-lg font-black tracking-widest"
                          />
                          <button
                            onClick={() => confirmarRetiradaPedido(pedidoAtivoEntregador)}
                            className="px-4 py-2 rounded-xl bg-sky-400 text-slate-950 font-black text-xs"
                          >
                            Confirmar Retirada
                          </button>
                        </div>
                      </div>
                    ) : (
                      <div className="bg-slate-950 border border-amber-500/40 rounded-xl p-3.5 space-y-3">
                        <label className="text-xs font-bold text-amber-400 block">
                          Confirmação de Entrega (PIN do Destinatário + Comprovante):
                        </label>
                        <input
                          type="text"
                          maxLength={4}
                          placeholder="PIN de 4 dígitos do destinatário"
                          value={pinEntregaInput}
                          onChange={(e) => setPinEntregaInput(e.target.value)}
                          className="w-full bg-slate-900 border border-slate-700 rounded-xl px-3 py-2 text-center text-lg font-black tracking-widest"
                        />

                        <SignaturePad
                          onSave={(data) => setAssinaturaTemp(data)}
                          onClear={() => setAssinaturaTemp(null)}
                        />

                        <label className="w-full py-2 rounded-xl bg-slate-900 border border-slate-700 text-xs text-slate-300 flex items-center justify-center gap-2 cursor-pointer">
                          <Camera className="w-4 h-4 text-emerald-400" />
                          {fotoEntregaTemp
                            ? 'Foto da entrega anexada ✓'
                            : 'Ou tirar foto do pacote entregue'}
                          <input
                            type="file"
                            accept="image/*"
                            className="hidden"
                            onChange={(e) => handleUploadImagem(e, setFotoEntregaTemp)}
                          />
                        </label>

                        <button
                          onClick={() => confirmarEntregaFinal(pedidoAtivoEntregador)}
                          className="w-full py-3 rounded-xl bg-emerald-500 text-slate-950 font-black text-sm"
                        >
                          Finalizar Entrega e Receber R${' '}
                          {pedidoAtivoEntregador.valorEntregador.toFixed(2)}
                        </button>
                      </div>
                    )}

                    <div className="bg-slate-950 border border-slate-800 rounded-xl p-3 space-y-2">
                      <div className="max-h-28 overflow-y-auto space-y-1 text-xs">
                        {pedidoAtivoEntregador.chat.map((m, idx) => (
                          <div key={idx}>
                            <span className="font-bold text-cyan-400">{m.autor}: </span>
                            <span className="text-slate-300">{m.texto}</span>
                          </div>
                        ))}
                      </div>
                      <div className="flex gap-2">
                        <input
                          type="text"
                          placeholder="Responder ao cliente..."
                          value={chatMensagem}
                          onChange={(e) => setChatMensagem(e.target.value)}
                          className="flex-1 bg-slate-900 border border-slate-800 rounded-xl px-3 py-2 text-xs"
                        />
                        <button
                          onClick={() =>
                            enviarChat(pedidoAtivoEntregador.id, entregadorAtivo.nome)
                          }
                          className="px-3 py-2 rounded-xl bg-emerald-500 text-slate-950"
                        >
                          <Send className="w-4 h-4" />
                        </button>
                      </div>
                    </div>
                  </div>
                ) : (
                  <div className="space-y-3">
                    <h3 className="text-xs font-bold uppercase tracking-wider text-slate-400">
                      Solicitações Próximas ({pedidosDisponiveisRadar.length})
                    </h3>
                    {!entregadorAtivo?.online ? (
                      <div className="bg-slate-900/70 border border-slate-800 rounded-2xl p-6 text-center text-xs text-slate-400">
                        Fique <strong>ONLINE</strong> acima para receber solicitações de entrega
                        na sua região.
                      </div>
                    ) : pedidosDisponiveisRadar.length === 0 ? (
                      <div className="bg-slate-900/70 border border-slate-800 rounded-2xl p-6 text-center text-xs text-slate-400">
                        Procurando encomendas próximas em{' '}
                        {db.config.cidades.find((c) => c.ativa)?.nome}...
                      </div>
                    ) : (
                      pedidosDisponiveisRadar.map((ped) => (
                        <div
                          key={ped.id}
                          className="bg-slate-900 border border-emerald-500/40 rounded-2xl p-4 space-y-3"
                        >
                          <div className="flex items-center justify-between">
                            <span className="px-2.5 py-1 rounded-lg bg-emerald-500/15 text-emerald-400 font-black text-base">
                              R$ {ped.valorEntregador.toFixed(2)}
                            </span>
                            <span className="text-xs text-slate-300 font-semibold">
                              {ped.distanciaKm} km • ~{ped.tempoEstimadoMin} min • {ped.pesoKg} kg
                            </span>
                          </div>
                          <div className="text-xs space-y-1 text-slate-300">
                            <p>
                              <strong className="text-sky-400">Coleta:</strong>{' '}
                              {ped.retiradaEndereco}
                            </p>
                            <p>
                              <strong className="text-amber-400">Destino:</strong>{' '}
                              {ped.destinoEndereco}
                            </p>
                          </div>
                          <button
                            onClick={() => aceitarPedido(ped.id)}
                            className="w-full py-3 rounded-xl bg-emerald-500 text-slate-950 font-black text-sm"
                          >
                            Aceitar Entrega
                          </button>
                        </div>
                      ))
                    )}
                  </div>
                )}

                {entregadorAtivo && (
                  <div className="bg-slate-900 border border-slate-800 rounded-2xl p-4 flex items-center justify-between">
                    <div>
                      <span className="text-[11px] text-slate-400 block">
                        Saldo Disponível ({entregadorAtivo.totalEntregas} entregas)
                      </span>
                      <span className="text-2xl font-black text-emerald-400">
                        R$ {entregadorAtivo.saldoDisponivel.toFixed(2)}
                      </span>
                      <span className="text-[10px] text-slate-500 block">
                        PIX: {entregadorAtivo.chavePix}
                      </span>
                    </div>
                    <button
                      onClick={solicitarSaquePix}
                      className="px-4 py-2.5 rounded-xl bg-emerald-500/20 border border-emerald-500/40 text-emerald-300 font-bold text-xs"
                    >
                      Solicitar Saque PIX
                    </button>
                  </div>
                )}
              </>
            )}
          </>
        )}

        {ambiente === 'admin' && (
          <div className="space-y-4">
            <div className="grid grid-cols-3 gap-2.5">
              <div className="bg-slate-900 border border-slate-800 rounded-2xl p-3">
                <span className="text-[10px] text-slate-400 block">Faturamento Bruto</span>
                <span className="text-base font-black text-white">
                  R$ {metricasAdmin.faturamentoBruto.toFixed(2)}
                </span>
              </div>
              <div className="bg-slate-900 border border-emerald-500/30 rounded-2xl p-3">
                <span className="text-[10px] text-emerald-400 block">
                  Comissão ({db.config.comissaoPlataformaPct}%)
                </span>
                <span className="text-base font-black text-emerald-400">
                  R$ {metricasAdmin.comissaoTotal.toFixed(2)}
                </span>
              </div>
              <div className="bg-slate-900 border border-slate-800 rounded-2xl p-3">
                <span className="text-[10px] text-slate-400 block">Ativas / Concluídas</span>
                <span className="text-base font-black text-cyan-400">
                  {metricasAdmin.emAndamento.length} / {metricasAdmin.concluidos.length}
                </span>
              </div>
            </div>

            <MapaUrbano
              retirada={metricasAdmin.emAndamento[0]?.retiradaCoord}
              destino={metricasAdmin.emAndamento[0]?.destinoCoord}
              entregadoresOnline={entregadoresOnline}
            />

            <div className="bg-slate-900 border border-slate-800 rounded-2xl p-4 space-y-3">
              <h3 className="font-bold text-sm text-white flex items-center gap-2">
                <Bike className="w-4 h-4 text-emerald-400" /> Frota & Homologação CONTRAN 996/2023
              </h3>
              {db.entregadores.map((ent) => (
                <div
                  key={ent.id}
                  className="bg-slate-950 border border-slate-800 rounded-xl p-3 space-y-2"
                >
                  <div className="flex items-center justify-between">
                    <div>
                      <p className="text-sm font-bold text-white">{ent.nome}</p>
                      <p className="text-[11px] text-slate-400">
                        {ent.veiculo.modelo} ({ent.veiculo.potenciaWatts}W •{' '}
                        {ent.veiculo.velocidadeMax} km/h)
                      </p>
                      <p className="text-[10px] text-emerald-400 mt-0.5">
                        {ent.validacaoLegal.categoriaLegal}
                      </p>
                    </div>
                    <span
                      className={`px-2 py-0.5 rounded-full text-[10px] font-bold uppercase ${
                        ent.statusAprovacao === 'aprovado'
                          ? 'bg-emerald-500/20 text-emerald-300'
                          : ent.statusAprovacao === 'reprovado'
                          ? 'bg-rose-500/20 text-rose-300'
                          : 'bg-amber-500/20 text-amber-300'
                      }`}
                    >
                      {ent.statusAprovacao}
                    </span>
                  </div>
                  <div className="flex gap-2">
                    <button
                      onClick={() => {
                        atualizarDb((prev) => ({
                          ...prev,
                          entregadores: prev.entregadores.map((e) =>
                            e.id === ent.id
                              ? { ...e, statusAprovacao: 'aprovado', bloqueado: false }
                              : e
                          )
                        }));
                        notificar(`Entregador ${ent.nome} aprovado!`);
                      }}
                      className="flex-1 py-1.5 rounded-lg bg-emerald-500 text-slate-950 font-bold text-xs"
                    >
                      Aprovar
                    </button>
                    <button
                      onClick={() => {
                        atualizarDb((prev) => ({
                          ...prev,
                          entregadores: prev.entregadores.map((e) =>
                            e.id === ent.id
                              ? {
                                  ...e,
                                  statusAprovacao: 'reprovado',
                                  online: false,
                                  bloqueado: true
                                }
                              : e
                          )
                        }));
                        notificar(`Entregador ${ent.nome} reprovado/bloqueado.`, 'erro');
                      }}
                      className="flex-1 py-1.5 rounded-lg bg-rose-500/20 border border-rose-500/40 text-rose-300 font-bold text-xs"
                    >
                      Reprovar / Bloquear
                    </button>
                  </div>
                </div>
              ))}
            </div>

            <div className="bg-slate-900 border border-slate-800 rounded-2xl p-4 space-y-3">
              <h3 className="font-bold text-sm text-white flex items-center gap-2">
                <Sliders className="w-4 h-4 text-cyan-400" /> Tarifas Dinâmicas & Comissão
              </h3>
              <div className="grid grid-cols-2 gap-2.5 text-xs">
                <div>
                  <label className="text-slate-400 block mb-1">Taxa Base (R$)</label>
                  <input
                    type="number"
                    step="0.5"
                    value={db.config.taxaBase}
                    onChange={(e) =>
                      atualizarDb((prev) => ({
                        ...prev,
                        config: { ...prev.config, taxaBase: Number(e.target.value) }
                      }))
                    }
                    className="w-full bg-slate-950 border border-slate-800 rounded-xl px-3 py-2"
                  />
                </div>
                <div>
                  <label className="text-slate-400 block mb-1">Preço por Km (R$)</label>
                  <input
                    type="number"
                    step="0.1"
                    value={db.config.precoPorKm}
                    onChange={(e) =>
                      atualizarDb((prev) => ({
                        ...prev,
                        config: { ...prev.config, precoPorKm: Number(e.target.value) }
                      }))
                    }
                    className="w-full bg-slate-950 border border-slate-800 rounded-xl px-3 py-2"
                  />
                </div>
                <div>
                  <label className="text-slate-400 block mb-1">Valor Mínimo (R$)</label>
                  <input
                    type="number"
                    step="0.5"
                    value={db.config.valorMinimo}
                    onChange={(e) =>
                      atualizarDb((prev) => ({
                        ...prev,
                        config: { ...prev.config, valorMinimo: Number(e.target.value) }
                      }))
                    }
                    className="w-full bg-slate-950 border border-slate-800 rounded-xl px-3 py-2"
                  />
                </div>
                <div>
                  <label className="text-slate-400 block mb-1">Comissão Plataforma (%)</label>
                  <input
                    type="number"
                    min="0"
                    max="50"
                    value={db.config.comissaoPlataformaPct}
                    onChange={(e) =>
                      atualizarDb((prev) => ({
                        ...prev,
                        config: {
                          ...prev.config,
                          comissaoPlataformaPct: Number(e.target.value)
                        }
                      }))
                    }
                    className="w-full bg-slate-950 border border-slate-800 rounded-xl px-3 py-2"
                  />
                </div>
              </div>
            </div>

            {db.saques.length > 0 && (
              <div className="bg-slate-900 border border-slate-800 rounded-2xl p-4 space-y-2.5">
                <h3 className="font-bold text-sm text-white">Repasses PIX Solicitados</h3>
                {db.saques.map((s) => (
                  <div
                    key={s.id}
                    className="bg-slate-950 border border-slate-800 rounded-xl p-3 flex items-center justify-between text-xs"
                  >
                    <div>
                      <p className="font-bold text-white">{s.entregadorNome}</p>
                      <p className="text-slate-400">
                        Chave: {s.chavePix} • R$ {s.valor.toFixed(2)}
                      </p>
                    </div>
                    {s.status === 'pendente' ? (
                      <button
                        onClick={() => {
                          atualizarDb((prev) => ({
                            ...prev,
                            saques: prev.saques.map((item) =>
                              item.id === s.id ? { ...item, status: 'pago' } : item
                            )
                          }));
                          notificar('Repasse PIX marcado como pago!');
                        }}
                        className="px-3 py-1.5 rounded-lg bg-emerald-500 text-slate-950 font-bold"
                      >
                        Pagar PIX
                      </button>
                    ) : (
                      <span className="text-emerald-400 font-bold">PAGO ✓</span>
                    )}
                  </div>
                ))}
              </div>
            )}

            <div className="bg-slate-900 border border-slate-800 rounded-2xl p-4 space-y-3">
              <h3 className="font-bold text-sm text-white flex items-center gap-2">
                <Building2 className="w-4 h-4 text-amber-400" /> Cidades e Regiões Atendidas
              </h3>
              <div className="flex gap-2">
                <input
                  type="text"
                  placeholder="Adicionar cidade (ex: Viçosa - MG)"
                  value={novaCidadeNome}
                  onChange={(e) => setNovaCidadeNome(e.target.value)}
                  className="flex-1 bg-slate-950 border border-slate-800 rounded-xl px-3 py-2 text-xs"
                />
                <button
                  onClick={() => {
                    if (!novaCidadeNome.trim()) return;
                    atualizarDb((prev) => ({
                      ...prev,
                      config: {
                        ...prev.config,
                        cidades: [
                          ...prev.config.cidades,
                          {
                            id: 'c-' + Date.now(),
                            nome: novaCidadeNome.trim(),
                            ativa: true,
                            pedidos: 0
                          }
                        ]
                      }
                    }));
                    setNovaCidadeNome('');
                    notificar('Nova cidade ativada!');
                  }}
                  className="px-3.5 py-2 rounded-xl bg-emerald-500 text-slate-950 font-bold text-xs"
                >
                  Adicionar
                </button>
              </div>
              <div className="space-y-1.5">
                {db.config.cidades.map((cid) => (
                  <div
                    key={cid.id}
                    className="flex items-center justify-between bg-slate-950 px-3 py-2 rounded-xl text-xs"
                  >
                    <span className="font-semibold text-slate-200">{cid.nome}</span>
                    <button
                      onClick={() =>
                        atualizarDb((prev) => ({
                          ...prev,
                          config: {
                            ...prev.config,
                            cidades: prev.config.cidades.map((c) =>
                              c.id === cid.id ? { ...c, ativa: !c.ativa } : c
                            )
                          }
                        }))
                      }
                      className={`px-2.5 py-1 rounded-lg font-bold text-[10px] ${
                        cid.ativa
                          ? 'bg-emerald-500/20 text-emerald-300'
                          : 'bg-slate-800 text-slate-400'
                      }`}
                    >
                      {cid.ativa ? 'Operação Ativa' : 'Em Expansão'}
                    </button>
                  </div>
                ))}
              </div>
            </div>

            <div className="bg-slate-900 border border-slate-800 rounded-2xl p-4 space-y-2.5">
              <h3 className="font-bold text-sm text-white">
                Banco em Nuvem Tempo Real (Firebase Opcional)
              </h3>
              <p className="text-[11px] text-slate-400">
                Cole abaixo o JSON <code>firebaseConfig</code> do seu projeto Firebase para
                sincronizar pedidos entre vários celulares em tempo real:
              </p>
              <textarea
                rows={3}
                placeholder='{"apiKey":"...","authDomain":"...","projectId":"...","appId":"..."}'
                value={firebaseJsonInput}
                onChange={(e) => setFirebaseJsonInput(e.target.value)}
                className="w-full bg-slate-950 border border-slate-800 rounded-xl p-2.5 text-xs font-mono"
              />
              <button
                onClick={() => {
                  localStorage.setItem('entrega_eletrica_firebase_cfg', firebaseJsonInput.trim());
                  notificar('Configuração Firebase salva!');
                }}
                className="w-full py-2 rounded-xl bg-cyan-500 text-slate-950 font-bold text-xs"
              >
                Salvar e Conectar Nuvem
              </button>
            </div>
          </div>
        )}
      </main>

      <nav className="fixed bottom-0 left-0 right-0 z-40 bg-slate-950/95 backdrop-blur-md border-t border-slate-800 px-3 py-2">
        <div className="max-w-3xl mx-auto grid grid-cols-3 gap-2">
          {[
            { id: 'cliente', label: 'Cliente', icon: Package },
            { id: 'entregador', label: 'Entregador', icon: Bike },
            { id: 'admin', label: 'Administrador', icon: ShieldCheck }
          ].map((tab) => {
            const Icon = tab.icon;
            const ativo = ambiente === tab.id;
            return (
              <button
                key={tab.id}
                onClick={() => setAmbiente(tab.id)}
                className={`py-2.5 rounded-2xl flex flex-col items-center justify-center gap-1 text-xs font-bold transition ${
                  ativo
                    ? 'bg-emerald-500 text-slate-950 shadow-lg shadow-emerald-500/20'
                    : 'text-slate-400 hover:text-slate-200'
                }`}
              >
                <Icon className="w-5 h-5" />
                <span>{tab.label}</span>
              </button>
            );
          })}
        </div>
      </nav>
    </div>
  );
}
