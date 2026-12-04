import React, { useEffect, useState } from "react";
import {
  collection,
  addDoc,
  query,
  orderBy,
  onSnapshot,
  serverTimestamp
} from "firebase/firestore";

const STATUS_ATIVOS = ["coletando", "em_rota", "aceito", "a_caminho", "em_andamento"];

const MENSAGENS_RAPIDAS = {
  cliente: [
    "Estou na portaria.",
    "Pode chamar no interfone.",
    "Eu mesmo vou receber.",
    "Deixe na recepção com o porteiro."
  ],
  entregador: [
    "Estou a caminho da entrega.",
    "Cheguei no local, pode descer?",
    "Estou no portão aguardando.",
    "Preciso confirmar o nome de quem recebe."
  ]
};

export default function PedidoChat({
  db,
  pedidoId,
  currentUserId,
  senderRole = "cliente",
  pedidoStatus = ""
}) {
  const [mensagens, setMensagens] = useState([]);
  const [texto, setTexto] = useState("");
  const [erro, setErro] = useState("");
  const [carregando, setCarregando] = useState(true);

  const chatAtivo = STATUS_ATIVOS.includes(pedidoStatus);
  const atalhos = MENSAGENS_RAPIDAS[senderRole] || MENSAGENS_RAPIDAS.cliente;

  useEffect(() => {
    if (!db || !pedidoId || !currentUserId) {
      setCarregando(false);
      return;
    }

    const q = query(
      collection(db, "pedidos", pedidoId, "mensagens"),
      orderBy("createdAt", "asc")
    );

    const unsubscribe = onSnapshot(
      q,
      (snapshot) => {
        const lista = snapshot.docs.map((doc) => ({
          id: doc.id,
          ...doc.data()
        }));
        setMensagens(lista);
        setCarregando(false);
      },
      () => {
        setErro("Não foi possível carregar as mensagens.");
        setCarregando(false);
      }
    );

    return () => unsubscribe();
  }, [db, pedidoId, currentUserId]);

  async function enviarMensagem(conteudo) {
    setErro("");
    const limpa = (conteudo || "").trim();

    if (!chatAtivo) {
      setErro("Este pedido não está mais em andamento.");
      return;
    }
    if (!limpa) return;
    if (limpa.length > 500) {
      setErro("Máximo de 500 caracteres por mensagem.");
      return;
    }

    try {
      await addDoc(collection(db, "pedidos", pedidoId, "mensagens"), {
        senderId: currentUserId,
        senderRole,
        text: limpa,
        createdAt: serverTimestamp()
      });
      setTexto("");
    } catch {
      setErro("Falha ao enviar mensagem. Verifique a conexão e as permissões.");
    }
  }

  function handleSubmit(e) {
    e.preventDefault();
    enviarMensagem(texto);
  }

  if (!pedidoId || !currentUserId) return null;

  return (
    <div
      style={{
        border: "1px solid #d1d5db",
        borderRadius: 12,
        padding: 12,
        background: "#ffffff",
        marginTop: 12
      }}
    >
      <div
        style={{
          display: "flex",
          justifyContent: "space-between",
          alignItems: "center",
          marginBottom: 8
        }}
      >
        <strong>Conversa do Pedido</strong>
        <span
          style={{
            fontSize: 12,
            padding: "2px 8px",
            borderRadius: 999,
            background: chatAtivo ? "#dcfce7" : "#f3f4f6",
            color: chatAtivo ? "#166534" : "#4b5563"
          }}
        >
          {chatAtivo ? "Chat aberto" : "Encerrado"}
        </span>
      </div>

      <div style={{ display: "flex", flexWrap: "wrap", gap: 6, marginBottom: 8 }}>
        {atalhos.map((frase) => (
          <button
            key={frase}
            type="button"
            disabled={!chatAtivo}
            onClick={() => enviarMensagem(frase)}
            style={{
              fontSize: 12,
              padding: "6px 10px",
              borderRadius: 999,
              border: "1px solid #cbd5e1",
              background: "#f8fafc",
              color: "#1e293b",
              cursor: chatAtivo ? "pointer" : "not-allowed"
            }}
          >
            {frase}
          </button>
        ))}
      </div>

      <div
        style={{
          maxHeight: 220,
          overflowY: "auto",
          display: "flex",
          flexDirection: "column",
          gap: 8,
          padding: 8,
          background: "#f9fafb",
          borderRadius: 8,
          marginBottom: 8
        }}
      >
        {carregando ? (
          <div style={{ fontSize: 12, color: "#6b7280" }}>Carregando mensagens...</div>
        ) : mensagens.length === 0 ? (
          <div style={{ fontSize: 12, color: "#6b7280" }}>
            Nenhuma mensagem ainda. Combine aqui detalhes como nome de quem recebe ou portão.
          </div>
        ) : (
          mensagens.map((msg) => {
            const minha = msg.senderId === currentUserId;
            return (
              <div
                key={msg.id}
                style={{
                  alignSelf: minha ? "flex-end" : "flex-start",
                  maxWidth: "82%",
                  padding: "8px 12px",
                  borderRadius: 10,
                  background: minha ? "#1d4ed8" : "#e5e7eb",
                  color: minha ? "#ffffff" : "#111827",
                  fontSize: 14
                }}
              >
                <div style={{ fontSize: 11, opacity: 0.8, marginBottom: 2 }}>
                  {minha
                    ? "Você"
                    : msg.senderRole === "entregador"
                    ? "Entregador"
                    : "Cliente"}
                </div>
                <div style={{ wordBreak: "break-word" }}>{msg.text}</div>
              </div>
            );
          })
        )}
      </div>

      <form onSubmit={handleSubmit} style={{ display: "flex", gap: 8 }}>
        <input
          type="text"
          maxLength={500}
          disabled={!chatAtivo}
          value={texto}
          onChange={(e) => setTexto(e.target.value)}
          placeholder={
            chatAtivo
              ? "Digite nome, portão ou recado..."
              : "Chat disponível apenas durante a entrega"
          }
          style={{
            flex: 1,
            padding: 10,
            borderRadius: 8,
            border: "1px solid #cbd5e1",
            fontSize: 14
          }}
        />
        <button
          type="submit"
          disabled={!chatAtivo}
          style={{
            padding: "10px 14px",
            borderRadius: 8,
            border: "none",
            background: chatAtivo ? "#111827" : "#9ca3af",
            color: "#ffffff",
            fontWeight: 600,
            cursor: chatAtivo ? "pointer" : "not-allowed"
          }}
        >
          Enviar
        </button>
      </form>

      {erro ? (
        <div style={{ color: "#b91c1c", fontSize: 12, marginTop: 6 }}>{erro}</div>
      ) : null}
    </div>
  );
}
