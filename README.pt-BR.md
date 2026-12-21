# Predator Ubuntu Sense

[English](README.md)

Fiz este projeto para controlar meu notebook Predator por um aplicativo comum do Ubuntu, sem rodar toda a interface como root. Ele mostra informações de hardware em tempo real, permite alterar as configurações compatíveis e salva predefinições.

É uma **central de controle que se integra ao [Linuwu Sense](https://github.com/0x7375646F/Linuwu-Sense), não um driver de kernel**. Ele lê interfaces do Linux e depende de um driver externo compatível, que você instala por conta própria.

![Tela Visão geral do Predator Ubuntu Sense (interface em português)](docs/screenshots/overview.webp)

*Visão geral na máquina de referência, com a interface em português do Brasil.*

## Funcionalidades

| Tela | O que faz (na v1.0.0) |
| --- | --- |
| **Visão geral** | CPU, GPU, temperaturas, RAM, armazenamento, bateria, RPM das ventoinhas e estado do sistema. A potência da CPU aparece em sessão autorizada, quando suportada. |
| **Desempenho** | Perfis de firmware disponíveis; ventoinhas CPU/GPU em modo automático, máximo ou manual limitado (50–100%). |
| **Iluminação** | Cor estática do teclado, quatro zonas, efeitos suportados, HSV/HEX e intensidade. O logotipo da tampa depende de verificação do alvo. |
| **Energia** | Bateria e alimentação, limites de bateria e opções de hardware compatíveis. A calibração exige supervisão e é de alto impacto. |
| **Predefinições** | Criar, editar, excluir e aplicar explicitamente, com resultado por etapa. |
| **Configurações** | Idioma, intervalo de atualização, autorização, capacidades, diagnósticos e orientações de recuperação. |

A interface está em inglês, português do Brasil e espanhol. As capacidades são detectadas durante a execução e limitadas pelas opções de compilação. Valores não suportados ou desconhecidos ficam indisponíveis; nada simulado é exibido como medição real.

## Compatibilidade

Máquina utilizada na validação física:

| | Máquina de referência |
| --- | --- |
| Notebook | Acer Predator Helios Neo 16 AI — PHN16-73 (PHN16-73-76TF) |
| Sistema | Ubuntu 26.04.1 LTS, GNOME Wayland |
| Kernel | 7.0.0-48-generic |
| BIOS | V1.26 |
| CPU / GPU | Intel Core Ultra 7 255HX / NVIDIA GeForce RTX 5070 |
| Driver externo | Linuwu Sense, revisão `4483b6c38b9bb963ac9ada9ca476578e0c63cc08` |
| Controlador RGB | ENEK5130 / 0CF2:5130 |

O Secure Boot estava desativado nessa máquina. É uma observação, não uma recomendação. Quando aplicável, é preciso um módulo assinado compatível ou uma configuração de módulos aprovada pelo administrador.

Não afirmo compatibilidade com outros modelos Predator ou Nitro, kernels, distribuições ou sessões. Alguns controles continuam condicionais mesmo no modelo de referência.

**Não suportado:** curva automática de ventoinhas em tempo real, troca do MUX da GPU, escrita no botão de iluminação e reaplicação em segundo plano no login ou na retomada. O atalho opcional da tecla PredatorSense exige um mapeamento GNOME Wayland verificado (veja o [INSTALL.md](INSTALL.md)).

**Limitação conhecida:** a parada de uma calibração de bateria depois que a sessão autorizada expirou ainda não foi validada em hardware real. Testes sintéticos não comprovam compatibilidade com hardware.

## Instalação

A distribuição é um pacote Debian com o aplicativo, a CLI e o helper privilegiado correspondentes, e uma política Polkit com autenticação administrativa. O pacote **não** instala nem substitui o Linuwu Sense, que já deve estar instalado e ser compatível.

Baixe o `.deb` amd64 e o `SHA256SUMS` na [versão v1.0.0](https://github.com/joaoalmeida25/predator-ubuntu-sense/releases/tag/v1.0.0) e siga o [INSTALL.md](INSTALL.md) (em inglês): requisitos, verificação de checksum, manutenção offline e reversão. Não misture uma instalação local em `/usr/local` com o pacote.

## Primeiro uso

1. Abra **Predator Ubuntu Sense** no menu de aplicativos.
2. Na abertura elegível em primeiro plano, o Ubuntu pede autenticação administrativa uma vez. Autorize só se quiser usar os controles.
3. Se cancelar, o painel continua em modo leitura. Use **Autorizar controles** no aviso ou em Configurações depois.
4. Altere apenas o que sua máquina suporta e leia as confirmações, principalmente de perfis, ventoinhas e calibração de bateria.
5. A sessão dura no máximo 15 minutos e foi projetada para terminar ao fechar o aplicativo, bloquear ou perder a sessão, ou suspender o sistema. A reautorização é sempre explícita; a atualização em segundo plano nunca pede senha.

Autorizar, por si só, não aplica predefinições nem altera hardware.

## Segurança

> [!IMPORTANT]
> Nunca execute a interface gráfica como root, crie regras de privilégio sem senha ou contorne uma capacidade indisponível. Se o resultado de uma escrita for incerto ou os controles estiverem bloqueados, pare e siga as orientações de recuperação do [SECURITY.md](SECURITY.md). Não repita a operação, não reaplique predefinições, não apague o estado protegido e não presuma que reiniciar resolve.

A interface continua sem privilégios. As escritas de hardware passam por comandos Rust validados e por um helper com autenticação administrativa, usando sessão curta e operações tipadas. O [SECURITY.md](SECURITY.md) descreve a fronteira de segurança, os limites e como relatar uma vulnerabilidade.

## Desenvolvimento

Desktop Tauri + React + TypeScript e um workspace Rust. As builds padrão a partir do código-fonte mantêm desligadas as opções candidatas de escrita em hardware.

```bash
git clone https://github.com/joaoalmeida25/predator-ubuntu-sense.git
cd predator-ubuntu-sense/apps/desktop
pnpm install --frozen-lockfile
pnpm test
pnpm build
```

Veja o [CONTRIBUTING.md](CONTRIBUTING.md) para requisitos, verificações Rust e regras de pull request, o [guia do desktop](apps/desktop/README.md) para o comportamento em execução e o [CHANGELOG.md](CHANGELOG.md) para o conteúdo da v1.0.0. Esses documentos estão em inglês.

## Uso de IA

Usei agentes de código com IA ao longo do desenvolvimento, incluindo implementação, testes, revisão e documentação. Sou responsável pela arquitetura, pela validação e pelas versões publicadas.

## Licença e agradecimentos

O código-fonte está sob a [licença MIT](LICENSE). Este projeto é independente do Linuwu Sense, mantido separadamente sob GPL-3.0; este repositório não distribui o módulo de kernel dele. Também usei IA na criação dos recursos visuais, incluindo o ícone do aplicativo. Não há arte oficial da Acer ou da Predator. Componentes de terceiros mantêm suas próprias licenças. Acer e Predator são marcas de seus respectivos proprietários.

Projeto comunitário, **sem afiliação ou endosso da Acer**. O controle de hardware depende do modelo; use por sua conta e risco.
