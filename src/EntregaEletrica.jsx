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
  const [avaliacaoNota, 
