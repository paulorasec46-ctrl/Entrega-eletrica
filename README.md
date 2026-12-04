# Entrega Elétrica — Muriaé, MG

Aplicativo de entregas rápidas com veículos elétricos leves (e-bikes e
autopropelidos, conforme Resolução CONTRAN nº 996/2023) em Muriaé - MG.

O cliente pede a entrega, o entregador online aceita, coleta, entrega e
recebe o valor direto via PIX. O app cobra do entregador uma taxa por
corrida, descontada dos créditos pré-pagos dele (ou Passe Livre).

## O que foi corrigido (dez/2026)

- **Sincronização real:** o app agora entra no Firebase com login anônimo
  ao abrir, e só depois liga os listeners do Firestore. Antes, o login por
  CPF era só local e os pedidos não chegavam no celular do entregador.
- **Chat do pedido:** o chat agora abre durante a corrida
  (status `coletando` / `em_rota`) e existe dos dois lados — cliente e
  entregador.
- **Login com Google no APK:** no Android (Capacitor) usa redirect em vez
  de popup, que não funciona na WebView.
- **2FA falso removido:** o código de 6 dígitos aparecia na mesma tela e
  não protegia nada. O acesso agora é CPF + senha (com hash SHA-256 para
  novos cadastros; senhas antigas são migradas no primeiro login).
- **Créditos:** se o entregador recusar/devolver uma corrida que já tinha
  aceito, a taxa descontada no aceite volta para o saldo dele.
- **Confirmar recebimento:** o cliente só vê esse botão quando o pedido
  está `em_rota`.
- **Notificações:** `@capacitor/local-notifications` foi adicionado às
  dependências e a permissão `POST_NOTIFICATIONS` ao APK.
- **Regras do banco versionadas:** `firestore.rules` e `firebase.json`
  agora estão no repositório.

## Como rodar

```bash
npm install
npm run dev     # abre em http://localhost:5173
npm run build   # gera a pasta dist/
```

O APK é gerado automaticamente pelo GitHub Actions
(`.github/workflows/build-apk.yml`) a cada push na `main`.

## Passos obrigatórios no Firebase Console (projeto `entrega-eletrica`)

Sem isso o app cai em **Modo Local** (só funciona no próprio aparelho)
e mostra um aviso na tela:

1. **Ativar o login anônimo:** Authentication → Sign-in method →
   **Anônimo** → Ativar → Salvar.
2. **Ativar o login com Google:** Authentication → Sign-in method →
   **Google** → Ativar → preencher o e-mail de suporte → Salvar.
3. **Publicar as regras do Firestore:** Firestore Database → Regras →
   copiar o conteúdo de `firestore.rules` → Publicar.
   (Ou, com o Firebase CLI: `firebase deploy --only firestore:rules`.)
4. **(Opcional) Trocar o PIN do admin:** o PIN atual continua valendo.
   Para trocá-lo sem mexer no código, crie/edite o documento
   `config/geral` no Firestore e adicione o campo `adminPin` (texto,
   mínimo 4 dígitos). O app passa a usar esse PIN.

## Estrutura

- `src/EntregaEletrica.jsx` — telas de cliente, entregador e admin.
- `src/PedidoChat.jsx` — chat do pedido (Firestore, em tempo real).
- `src/main.jsx` — entrada do React.
- `capacitor.config.json` — `br.com.entregaeletrica.app`.
