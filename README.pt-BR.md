<div align="center">
  <img src="apps/desktop/src-tauri/icons/256x256.png" width="96" alt="Marca do projeto Predator Ubuntu Sense">

  <h1>Predator Ubuntu Sense</h1>
  <p><strong>Seu Predator. Seu desktop Linux.</strong></p>
  <p>Central de controle desktop não oficial para notebooks Acer Predator compatíveis no Ubuntu.</p>
  <p>Ubuntu · Rust · Tauri 2 · React · MIT</p>
  <p><a href="README.md">English</a> | Português (Brasil)</p>
</div>

---

**Versão 1.0.0:** o pacote Debian passou por testes de instalação em ambiente isolado e homologação manual no equipamento de referência. Consulte as [GitHub Releases](https://github.com/joaoalmeida25/predator-ubuntu-sense/releases) para verificar os artefatos publicados.

[Funcionalidades](#funcionalidades) · [Compatibilidade](#compatibilidade) · [Instalação](#instalação) · [Primeiro uso](#primeiro-uso) · [Segurança](#segurança) · [Desenvolvimento](#desenvolvimento)

## Por que Predator Ubuntu Sense?

Gerencie os controles de hardware compatíveis do seu Predator em uma única aplicação desktop nativa, sem executar toda a interface gráfica como root. Acompanhe informações de hardware, ajuste configurações disponíveis e salve predefinições para usar depois.

O Predator Ubuntu Sense é uma **central de controle, não um substituto para o driver de kernel**. Utiliza interfaces Linux e um driver externo compatível, incluindo o [Linuwu Sense](https://github.com/0x7375646F/Linuwu-Sense), quando necessário.

## Funcionalidades

| Tela | O que é possível fazer na build revisada com controles habilitados |
| --- | --- |
| **Visão geral** | Acompanhar CPU, GPU, temperaturas, RAM, armazenamento, bateria, RPM das ventoinhas e estado do sistema. A potência da CPU fica disponível em sessão autorizada quando suportada. |
| **Desempenho** | Selecionar perfis de firmware disponíveis e controlar ventoinhas CPU/GPU nos modos automático, máximo ou manual limitado (50–100%). |
| **Iluminação** | Ajustar cor estática do teclado, quatro zonas, efeitos suportados, HSV/HEX e intensidade. O logotipo da tampa depende de verificação do alvo. |
| **Energia** | Monitorar bateria e alimentação, configurar limites e opções de hardware compatíveis. Calibração exige supervisão e é uma operação de alto impacto. |
| **Predefinições** | Criar, editar, excluir e aplicar explicitamente configurações revisadas, com resultados por etapa. |
| **Configurações** | Alterar idioma e intervalo de atualização, autorizar controles, consultar capacidades, diagnósticos e orientações de recuperação. |

A interface está disponível em inglês, português brasileiro e espanhol. As capacidades são detectadas durante a execução e limitadas pelas configurações de compilação. Valores desconhecidos ou não suportados ficam indisponíveis, sem apresentar simulações como medições reais.

## Compatibilidade

| Ambiente de referência | Configuração testada localmente |
| --- | --- |
| Notebook | Acer Predator Helios Neo 16 AI — PHN16-73 (PHN16-73-76TF) |
| Sistema | Ubuntu 26.04.1 LTS, GNOME Wayland |
| Kernel | 7.0.0-48-generic |
| BIOS | V1.26 |
| CPU / GPU | Intel Core Ultra 7 255HX / NVIDIA GeForce RTX 5070 |
| Driver externo | Linuwu Sense, revisão `4483b6c38b9bb963ac9ada9ca476578e0c63cc08` |
| Controlador RGB | ENEK5130 / 0CF2:5130 |

O Secure Boot estava desativado na máquina de referência; isso é uma observação, não uma recomendação para desativá-lo. Quando aplicável, é necessário um módulo assinado compatível ou uma configuração aprovada pelo administrador.

Essa é uma **referência de uma única máquina**, não uma garantia de compatibilidade com outros modelos Predator ou Nitro, kernels, distribuições ou sessões gráficas. Alguns controles continuam condicionais mesmo no modelo de referência.

**Fora do escopo suportado:** controle automático por curva de ventoinhas, alteração do MUX da GPU, escrita no botão de iluminação e reaplicação automática no login/retorno da suspensão. O atalho físico PredatorSense é opcional e requer mapeamento GNOME Wayland verificado. Consulte os [detalhes de instalação e compatibilidade](INSTALL.md).

## Instalação

A distribuição utiliza um pacote Debian contendo o desktop, CLI e helper privilegiado correspondentes, além da política Polkit com autenticação administrativa. O pacote **não** instala nem substitui o Linuwu Sense.

Baixe o pacote Debian amd64 aprovado e seu checksum SHA-256 nas [GitHub Releases](https://github.com/joaoalmeida25/predator-ubuntu-sense/releases), quando disponíveis. Consulte [INSTALL.md](INSTALL.md) para requisitos, verificação de integridade, instalação e manutenção com o aplicativo fechado. Não misture a instalação local com o pacote Debian. O driver externo deve estar instalado e ser compatível.

## Primeiro uso

1. Abra **Predator Ubuntu Sense** no menu de aplicativos.
2. Na abertura elegível em primeiro plano, o Ubuntu solicita autenticação administrativa uma vez. Autorize apenas se desejar utilizar os controles compatíveis.
3. Se cancelar, a leitura do painel continua disponível. Use **Autorizar controles** no aviso ou em Configurações quando desejar.
4. Altere somente configurações suportadas. Leia os avisos e confirmações, especialmente de perfis, ventoinhas e calibração.
5. A sessão expira em até 15 minutos e foi projetada para encerrar com o aplicativo, bloqueio ou perda da sessão gráfica e suspensão. A reautorização é explícita; a atualização em segundo plano não solicita senha.

Operações sensíveis podem exigir autenticação separada. Autorizar por si só não aplica predefinições nem altera hardware.

## Segurança

> [!IMPORTANT]
> Nunca execute a interface gráfica como root, utilize regras sem senha ou contorne uma capacidade indisponível. Se o resultado de uma alteração for incerto ou os controles estiverem bloqueados, interrompa as operações e siga as orientações de recuperação. Não repita comandos, reaplique predefinições, apague estado protegido nem presuma que reiniciar resolve a operação.

A interface permanece sem privilégios administrativos. As alterações de hardware passam por comandos Rust validados e um helper com autenticação administrativa. O broker utiliza sessão curta, operações tipadas e despacho protegido. Consulte [SECURITY.md](SECURITY.md) para entender a fronteira de segurança, limitações e relato de problemas.

## Desenvolvimento

O monorepo reúne um desktop Tauri + React + TypeScript e um workspace Rust. Builds normais a partir do código-fonte mantêm os controles candidatos de hardware desabilitados por padrão.

```bash
git clone https://github.com/joaoalmeida25/predator-ubuntu-sense.git
cd predator-ubuntu-sense
cd apps/desktop
pnpm install --frozen-lockfile
pnpm test
pnpm build
```

Consulte os requisitos e verificações adicionais em [CONTRIBUTING.md](CONTRIBUTING.md). O [guia de desenvolvimento desktop](apps/desktop/README.md) detalha atualização, autorização e predefinições. Veja [CHANGELOG.md](CHANGELOG.md) para as alterações da v1.0.0.

## Licença e agradecimentos

O código-fonte do projeto declara a [licença MIT](LICENSE). Os recursos visuais foram criados com IA durante o desenvolvimento, conforme o autor. Componentes de terceiros mantêm suas respectivas licenças. O Linuwu Sense é mantido separadamente sob licença GPL-3.0 própria; este repositório não distribui seu módulo de kernel. Acer e Predator são marcas de seus respectivos proprietários.

Este é um projeto independente, **sem afiliação ou endosso da Acer**. O controle de hardware é específico do modelo e deve ser utilizado por sua conta e risco.
