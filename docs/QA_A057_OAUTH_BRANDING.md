# A05.7 - Identidade OAuth e plano de homologacao Android

## Evidencias administrativas (01/12/2026)

Projeto existente potobatata-b71f3, Google Auth Platform / Branding.
Nome cadastrado: Pote Batata Pro. Proposta: PDV NUCLEOBIT (com acento no campo).
Email de suporte ja cadastrado: pixmcp@gmail.com.
Pagina inicial, politica de privacidade e termos vazios.
Dominio de branding existente: potobatata-b71f3.firebaseapp.com.
Console informa que a marca precisa ser verificada antes de aparecer aos usuarios.
O botao Salvar permaneceu desabilitado apos inserir nome e contato existente.
Nenhuma alteracao de branding foi confirmada ou publicada; nao alterar audiencia,
clientes, escopos, dominios Firebase Auth, credenciais ou regras.

## Checklist para verificacao sem comprometer o login

1. Revisar com o proprietario a identidade juridica do responsavel e contato de privacidade.
2. Preparar e aprovar politica de privacidade e termos publicos reais (nao usar URLs ficticias).
3. Confirmar propriedade de nucleobit.com.br no Google, se solicitada pelo console.
4. Cadastrar homepage https://nucleobit.com.br/ e links de documentos aprovados.
5. Usar monograma aprovado assets/brand/nb-original-flat.webp, derivado PNG quadrado
   em 120x120, sem redesenhar, se o console exigir logo.
6. Submeter verificacao da marca apenas apos conferir requisitos, sem comprar servicos.
7. Revalidar abertura OAuth e sessao completa com conta QA, mantendo o dominio legado.

## Inventario tecnico para elaborar a politica (nao e politica publicada)

- firebase_integration.js usa GoogleAuthProvider e signInWithPopup; perfil por UID,
  nome de exibicao e foto. firebase_app.mjs identifica o projeto existente.
- Firestore armazena registros operacionais por conta; v5_storage.mjs implementa
  persistencia V5. Regras e testes de isolamento existem, mas nao provam ausencia de
  todos os riscos. Confirmar retencao, exclusao, recuperacao, exportacao e suporte.
- Cardapio publico usa documentos publicMenus; checkout real desabilitado.
  Demonstracao e carrinho local nao devem ser descritos como pedidos reais.
- Voice Studio e carteira IA COIN: descrever apenas funcionalidades efetivamente
  disponibilizadas, tratamento de texto/voz, fornecedores e condicoes de uso
  apos verificar fluxos reais. Nao afirmar que nenhum terceiro recebe dados.
- Confirmar titular juridico, bases legais, prazos de retencao, canais de direitos,
  transferencias internacionais, publicidade, precos, cancelamento e licencas.
  Nao inventar CNPJ, endereco, garantias de seguranca ou politica de exclusao.
- Termos precisam separar FREE, PRO, licencas e recursos piloto; revisar condicoes
  comerciais antes de publica-los. Este documento e interno, nao uma politica legal.

## Homologacao Android

- Android CLI e Java disponiveis; SDK/ADB, APK original e dispositivo conectado
  nao localizados. Nenhuma instalacao nativa confirmada.
- Instalar PWA pelo Chrome em Android fisico; testar abertura OAuth, cancelamento,
  retorno, sessao com conta QA dedicada, logout, sincronizacao entre dispositivos,
  retomada offline, notificacoes e back navigation. Usar registros ficticios.
- Se APK existente for disponibilizado, verificar hash, assinatura e pacote antes
  de instalar. Nao gerar outro APK pago. Teste Floot web nao e APK nativo.
- test_nucleobit_android_touch_oauth.cjs cobre Chrome com viewport e toque Android
  emulado, metadados OG, imagem responsiva e chegada ao Google, sem credenciais.
