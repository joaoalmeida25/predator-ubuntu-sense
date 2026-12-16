import type { Dictionary } from "./en-us.dictionary.ts";

export const ptBR: Dictionary = {
  "common.notAvailable": "Indisponível",
  "common.notReported": "Nada informado.",
  "common.yes": "Sim",
  "common.no": "Não",
  "common.unknown": "Desconhecido",
  "common.on": "ligado",
  "common.off": "desligado",
  "common.enabled": "Ativado",
  "common.disabled": "Desativado",
  "common.available": "Disponível",
  "common.unavailable": "Indisponível",
  "common.automatic": "Automático",
  "common.retry": "Tentar novamente",
  "common.retrying": "Tentando…",
  "common.refresh": "Atualizar",
  "common.refreshing": "Atualizando…",
  "common.dismiss": "Dispensar",
  "common.cancel": "Cancelar",
  "common.applying": "Aplicando…",
  "common.applied": "Aplicado",
  "common.saving": "Salvando…",
  "common.readOnly": "Somente leitura",
  "common.originalMessage": "Mensagem original",
  "common.color": "Cor",
  "common.brightness": "Brilho",

  "nav.label": "Navegação principal",
  "nav.dashboard": "Visão geral",
  "nav.performance": "Desempenho",
  "nav.lighting": "Iluminação",
  "nav.power": "Energia",
  "nav.presets": "Predefinições",
  "nav.settings": "Configurações",

  "shell.status": "Estado do aplicativo",
  "shell.live": "Dados ao vivo",
  "shell.stale": "Dados desatualizados",
  "shell.offline": "Sem dados",
  "shell.reading": "Lendo…",
  "shell.device": "Dispositivo atual",
  "shell.modelUnknown": "Modelo indisponível",
  "shell.osUnknown": "Sistema indisponível",
  "shell.profileUnknown": "Perfil indisponível",

  "snapshot.error": "Não foi possível ler o estado do sistema",
  "snapshot.stale":
    "Exibindo os últimos valores conhecidos. Os controles ficam desativados até que uma leitura funcione.",
  "snapshot.loading": "Lendo o estado do sistema…",

  "hold.title": "Os controles de hardware estão bloqueados.",
  "hold.guidance":
    "Não tente novamente. O estado do bloqueio pode ser desconhecido, ou uma operação anterior pode estar pendente ou concluída. Isso não indica que houve uma gravação. Consulte Configurações e solicite a revisão de um administrador.",

  "feedback.confirmed": "{name}: {state}. Confirmado por uma nova leitura.",
  "feedback.different":
    "{name}: a solicitação foi aceita, mas o sistema ainda informa {state}.",
  "feedback.unreadable":
    "{name}: a solicitação foi aceita, mas não foi possível ler o estado atual.",

  "dashboard.usedMemory": "Memória em uso",
  "profile.eco": "Econômico",
  "profile.quiet": "Silencioso",
  "profile.balanced": "Equilibrado",
  "profile.performance": "Desempenho",
  "profile.turbo": "Turbo",
  "lighting.raw": "Estado de iluminação reportado",
  "lighting.zonesEffects": "Zonas e efeitos",
  "lighting.chooseZone": "Escolha uma zona",
  "lighting.chooseEffect": "Escolha um efeito",
  "presets.confirmApply": "Aplicar a predefinição “{name}”?",
  "profile.confirm":
    "Aplicar {profile}? Quiet e Eco solicitam ventoinhas em Automático antes da troca de perfil, mesmo que a troca falhe. Mantenha o carregador conectado. Confirme que você está supervisionando a refrigeração e consegue restaurar o modo Automático de forma independente.",
  "profile.eco.description": "Mais autonomia de bateria e menos ruído.",
  "profile.quiet.description": "Operação silenciosa para tarefas leves.",
  "profile.balanced.description": "Equilíbrio entre desempenho e ruído.",
  "profile.performance.description":
    "Mais desempenho para aplicativos exigentes.",
  "profile.turbo.description": "Desempenho máximo para cargas pesadas.",
  "profile.other.description": "Perfil informado pelo sistema.",

  "metric.temperature": "Temperatura",
  "metric.load": "Uso",
  "metric.frequency": "Frequência",
  "metric.power": "Consumo",
  "metric.cpuPowerBusy": "N/D · controles ocupados",
  "settings.controlsBusy": "Os controles da sessão estão ocupados",
  "settings.controlsWaiting": "Aguardando autorização administrativa…",
  "metric.cpuPowerLocked": "N/D · autorize os controles",
  "metric.cpuEnergyUnavailable": "N/D · leitura do pacote indisponível",
  "settings.controlsActive": "Controles da sessão autorizados",
  "settings.controlsClosed": "Os controles da sessão exigem autorização",
  "settings.authorizeControls": "Autorizar controles e potência da CPU",
  "metric.coreClock": "Clock do núcleo",
  "metric.memoryClock": "Clock da memória",
  "metric.videoMemory": "Memória de vídeo",
  "metric.memory": "Memória",
  "metric.usedOfTotal": "{used} de {total}",
  "metric.battery": "Bateria",

  "dashboard.description": "Informações do sistema e telemetria ao vivo.",
  "dashboard.cpu": "Processador",
  "dashboard.gpu": "Placa de vídeo",
  "dashboard.device": "Dispositivo",
  "dashboard.energy": "Energia e refrigeração",
  "dashboard.runtime": "Integração",
  "dashboard.system": "Sistema",
  "dashboard.kernel": "Kernel",
  "dashboard.bios": "BIOS",
  "dashboard.totalMemory": "Memória instalada",
  "dashboard.activeProfile": "Perfil ativo",
  "dashboard.ac": "Carregador",
  "dashboard.acConnected": "Conectado",
  "dashboard.acDisconnected": "Desconectado",
  "dashboard.noFans": "Nenhuma ventoinha informada.",
  "dashboard.linuwu": "Módulo Linuwu",
  "dashboard.loaded": "Carregado",
  "dashboard.notLoaded": "Não carregado",
  "dashboard.platformProfile": "Perfil de plataforma",
  "dashboard.senseInterface": "Interface Sense",
  "dashboard.conflict": "Conflito",
  "dashboard.missing": "Ausente",

  "storage.title": "Armazenamento",
  "storage.total": "Capacidade total das unidades: {total}",
  "storage.unknownDrive": "Unidade não identificada",
  "storage.mounted": "Montado",
  "storage.unmounted": "Não montado",
  "storage.usage": "{used} em uso · {free} livres",
  "storage.noVolumes": "Nenhum volume informado nesta unidade.",
  "storage.physical": "Capacidade física {size}",
  "storage.partial": "Parcial",
  "storage.measuredArea": "Área medida: {size}",
  "storage.usedLabel": "Em uso",
  "storage.freeLabel": "Livre",
  "storage.rootVolume": "Volume do sistema",
  "storage.rootOnly":
    "Apenas o volume do sistema foi informado. A lista de unidades está indisponível.",

  "performance.description":
    "Mantenha o carregador conectado. Quiet e Eco solicitam ventoinhas em Automático antes da troca de perfil.",
  "performance.profiles": "Perfis de desempenho",
  "performance.noProfiles": "Nenhum perfil de desempenho informado.",
  "performance.apply": "Aplicar o perfil {profile}",
  "performance.applying": "Aplicando o perfil {profile}",
  "performance.active": "O perfil {profile} está ativo",
  "performance.load": "CPU e GPU",
  "performance.cooling": "Refrigeração",
  "performance.manual": "Velocidades manuais",
  "performance.fanSetting": "Ajuste no driver",
  "performance.fanPair": "CPU {cpu}% · GPU {gpu}%",
  "performance.cpuFan": "Ventoinha da CPU",
  "performance.gpuFan": "Ventoinha da GPU",
  "performance.setManual": "Definir velocidades manuais",
  "performance.manualWarning":
    "As velocidades manuais podem persistir. Prepare antes uma recuperação independente e volte para Automático ao terminar. Um bloqueio também impede o modo Automático.",

  "fanMode.auto": "Automático",
  "fanMode.max": "Máximo",
  "fanMode.manual": "Manual",

  "curve.title": "Curva das ventoinhas (somente configuração)",
  "curve.help":
    "A curva salva não controla as ventoinhas. A prévia avalia uma amostra sem alterar as velocidades. Use de 2 a 8 temperaturas crescentes por ventoinha, com velocidades que nunca diminuem e terminam em 100%.",
  "curve.cpu": "Curva da CPU",
  "curve.gpu": "Curva da GPU",
  "curve.temperature": "°C",
  "curve.percent": "Ventoinha %",
  "curve.remove": "Remover",
  "curve.add": "Adicionar ponto",
  "curve.save": "Salvar curva",
  "curve.preview": "Testar uma amostra",
  "curve.reload": "Recarregar curva salva",
  "curve.hysteresis": "Histerese (°C)",
  "curve.dwell": "Permanência mínima (segundos)",
  "curve.staleAfter": "Amostra expira após (segundos)",
  "curve.maximum": "Temperatura máxima (°C)",
  "curve.saved": "Curva salva. Ela não controla as ventoinhas.",
  "curve.previewResult": "Somente prévia: {value}. Nada foi alterado.",
  "curve.previewHalted":
    "Prévia interrompida. Revise o bloqueio de hardware em Configurações.",

  "lighting.description":
    "Cores e efeitos do teclado, logotipo da tampa e verificação de dispositivos.",
  "lighting.unavailable": "Alguns controles de iluminação estão indisponíveis",
  "lighting.keyboard": "Teclado",
  "lighting.hardwareBrightness": "Brilho do hardware",
  "lighting.hexColor": "Cor hexadecimal (#RRGGBB)",
  "lighting.invalidHex": "Digite uma cor no formato #RRGGBB.",
  "lighting.hue": "Matiz",
  "lighting.saturation": "Saturação",
  "lighting.value": "Valor",
  "lighting.vivid": "Intensificar",
  "lighting.undoVivid": "Desfazer",
  "lighting.swatches": "Paleta de cores",
  "lighting.swatch.red": "Vermelho",
  "lighting.swatch.green": "Verde",
  "lighting.swatch.blue": "Azul",
  "lighting.swatch.white": "Branco",
  "lighting.swatch.cyan": "Ciano",
  "lighting.swatch.magenta": "Magenta",
  "lighting.swatch.yellow": "Amarelo",
  "lighting.swatch.purple": "Roxo",
  "lighting.mode": "Tipo de iluminação",
  "lighting.mode.static": "Cor única",
  "lighting.mode.zones": "Por zona",
  "lighting.mode.effects": "Efeitos",
  "lighting.zone": "Zona",
  "lighting.zoneName": "Zona {zone}",
  "lighting.effect": "Efeito",
  "lighting.speed": "Velocidade",
  "lighting.direction": "Direção da onda",
  "lighting.directionName": "Direção {direction}",
  "lighting.applyStatic": "Aplicar ao teclado inteiro",
  "lighting.applyZone": "Aplicar à zona {zone}",
  "lighting.applyEffect": "Aplicar {effect}",
  "lighting.noZones": "Nenhuma zona oferecida por esta versão.",
  "lighting.noEffects": "Nenhum efeito oferecido por esta versão.",
  "lighting.noKeyboard": "Nenhum teclado controlável informado.",
  "lighting.draftNote":
    "Prévia da sua seleção. O dispositivo não informa a iluminação atual.",
  "lighting.cover": "Logotipo da tampa",
  "lighting.button": "Botão de iluminação",
  "lighting.staticOnly": "Cor única",
  "lighting.probeOnly": "Somente verificação",
  "lighting.applyTo": "Aplicar a: {device}",
  "lighting.probe": "Verificar: {device}",
  "lighting.probeHelp":
    "A verificação exige autorização. Ela seleciona o alvo e confere a resposta, sem enviar nenhuma cor.",
  "lighting.noDevices": "Nenhum dispositivo de iluminação informado.",
  "lighting.lastRequested": "Última solicitação do aplicativo (não verificada) · {color} · {brightness}",
  "lighting.currentUnknown": "Iluminação atual desconhecida",
  "lighting.accepted":
    "O dispositivo aceitou a solicitação. O resultado visual não foi verificado; confira no próprio dispositivo.",

  "device.keyboard": "Teclado",
  "device.lid": "Logotipo da tampa",
  "device.button": "Botão de iluminação",

  "effect.breathing": "Respiração",
  "effect.neon": "Neon",
  "effect.wave": "Onda",
  "effect.zoom": "Zoom",
  "effect.meteor": "Meteoro",
  "effect.twinkling": "Cintilante",

  "setting.performanceProfile": "Perfil de desempenho",
  "setting.fanMode": "Modo das ventoinhas",
  "setting.batteryLimiter": "Limitador de bateria",
  "setting.batteryLimiter.description":
    "Limita a carga para ajudar a preservar a bateria.",
  "setting.bootSound": "Som de inicialização",
  "setting.bootSound.description":
    "Toca o som do firmware quando o notebook liga.",
  "setting.backlightTimeout": "Desligamento da luz do teclado",
  "setting.backlightTimeout.description":
    "Desliga a luz do teclado quando ele está ocioso.",
  "setting.lcdOverride": "Overdrive do LCD",
  "setting.lcdOverride.description":
    "Ajuste de resposta da tela feito pelo firmware.",
  "setting.usbCharging": "Carregamento USB",
  "setting.usbCharging.description":
    "Carrega dispositivos USB com o notebook desligado, até um nível de bateria.",

  "power.description": "Estado da bateria e ajustes de energia do firmware.",
  "power.currentState": "Estado atual",
  "power.pending": "Aguardando autorização e confirmação…",
  "power.usbLevel": "Até {level}%",
  "power.usbOff": "Desligado",
  "power.enable": "Ativar",
  "power.disable": "Desativar",
  "power.calibration": "Calibração da bateria",
  "power.calibration.running": "Em andamento",
  "power.calibration.idle": "Parada",
  "power.calibration.help":
    "Mantenha o carregador conectado durante todo o ciclo. O aplicativo não o supervisiona. Para iniciar, é preciso confirmar a alimentação e desativar o limitador.",
  "power.calibration.consent": "Entendo e quero iniciar um ciclo completo.",
  "power.calibration.start": "Iniciar calibração",
  "power.calibration.stop": "Parar calibração",

  "presets.description": "Salve grupos de ajustes e aplique quando quiser.",
  "presets.saved": "Predefinições salvas",
  "presets.new": "Nova predefinição",
  "presets.edit": "Editar predefinição",
  "presets.loading": "Carregando predefinições…",
  "presets.empty": "Nenhuma predefinição salva.",
  "presets.listStale":
    "Esta lista pode estar desatualizada. A aplicação fica desativada até o recarregamento.",
  "presets.unconfirmed":
    "A última alteração não foi confirmada. Salvar e excluir ficam bloqueados até a lista recarregar.",
  "presets.apply": "Aplicar",
  "presets.applySupported": "Aplicar ajustes compatíveis",
  "presets.applyNamed": "{action}: predefinição {name}",
  "presets.editAction": "Editar",
  "presets.editNamed": "Editar a predefinição {name}",
  "presets.delete": "Excluir",
  "presets.deleteNamed": "Excluir a predefinição {name}",
  "presets.deleting": "Excluindo…",
  "presets.confirmDelete": "Confirmar exclusão",
  "presets.changed": "Alterada desde a última visualização.",
  "presets.reviewed": "Já revisei",
  "presets.reviewNamed": "Confirmar a revisão da predefinição {name}",
  "presets.partial":
    "Compatibilidade parcial. Indisponível no momento: {features}.",
  "presets.unsupported":
    "Nada pode ser aplicado. Indisponível no momento: {features}.",
  "presets.reminder": "Lembrete de sessão",
  "presets.reminderHelp":
    "Substitui o lembrete atual por exatamente esta predefinição. Nada é aplicado automaticamente. O lembrete no login exige a abertura no login, em Configurações. O lembrete ao retomar exige que o aplicativo fique aberto.",
  "presets.reminderLogin": "Só no login",
  "presets.reminderResume": "Só ao retomar",
  "presets.reminderBoth": "Ambos",
  "presets.lastApply": "Última aplicação",
  "presets.dismissReport": "Dispensar relatório",
  "presets.outcome.applied": "Aplicado",
  "presets.outcome.unsupported": "Não compatível",
  "presets.outcome.unknown": "Resultado desconhecido",
  "presets.outcome.skipped": "Ignorado",
  "presets.outcome.failed": "Falhou",
  "presets.name": "Nome",
  "presets.save": "Salvar predefinição",
  "presets.clear": "Limpar",
  "presets.cancelEdit": "Cancelar edição",
  "presets.unchanged": "Não alterar",
  "presets.notAvailable": "{value} (indisponível no momento)",
  "presets.section.performance": "Desempenho e refrigeração",
  "presets.section.lighting": "Iluminação",
  "presets.section.power": "Energia",
  "presets.manualPair": "Par manual",
  "presets.copyCurve": "Copiar curva (somente configuração)",
  "presets.keyboardEffect": "Efeito do teclado",
  "presets.effectSpeed": "Velocidade do efeito",
  "presets.noteUnavailable": "Indisponível no momento",
  "presets.noteWholeKeyboard": "Teclado inteiro",
  "presets.zoneRow": "Zona {zone} do teclado",
  "presets.colorOf": "Cor: {name}",
  "presets.brightnessOf": "Brilho: {name}",
  "presets.manualWarning":
    "As velocidades manuais podem persistir. Prepare uma recuperação independente antes de aplicar.",
  "presets.error.name": "Informe um nome para a predefinição.",
  "presets.error.length": "Use no máximo {limit} caracteres no nome.",
  "presets.error.control": "Remova os caracteres de controle do nome.",
  "presets.error.fan":
    "Escolha um modo das ventoinhas, um par manual ou uma curva salva.",
  "presets.error.lighting":
    "Escolha cor única no teclado, zonas ou um único efeito.",
  "presets.error.empty": "Escolha pelo menos um ajuste para alterar.",
  "presets.part.none": "Nenhum ajuste",
  "presets.part.profile": "Perfil {profile}",
  "presets.part.fanMode": "Ventoinhas em {mode}",
  "presets.part.light": "{name} {color} a {brightness}%",
  "presets.part.toggle": "{name} {state}",
  "presets.part.usb": "Carregamento USB até {level}%",
  "presets.part.manual":
    "Manual CPU {cpu}% GPU {gpu}%. Pode persistir. Prepare uma recuperação independente antes de aplicar.",
  "presets.part.curve": "Curva (somente configuração) {curve}",
  "presets.part.effect":
    "Teclado {effect} {color} a {brightness}%, velocidade {speed}, direção {direction}",
  "presets.curveSummary":
    "CPU {cpu} GPU {gpu} · histerese {hysteresis}°C, permanência {dwell}s, expiração {stale}s, máxima {maximum}°C",

  "feature.profile": "perfil de desempenho",
  "feature.fanMode": "modo das ventoinhas",
  "feature.fanManual": "ventoinhas em manual",
  "feature.fanCurve": "curva (somente configuração)",
  "feature.batteryLimiter": "limitador de bateria",
  "feature.bootSound": "som de inicialização",
  "feature.backlightTimeout": "desligamento da luz do teclado",
  "feature.lcdOverride": "overdrive do LCD",
  "feature.usbCharging": "carregamento USB",
  "feature.keyboard": "iluminação do teclado",
  "feature.lid": "iluminação do logotipo da tampa",
  "feature.lighting": "iluminação de {device}",
  "feature.zone": "Zona {zone}",
  "feature.effect": "efeito {effect}",

  "settings.description": "Preferências, sessão e diagnóstico.",
  "settings.preferences": "Preferências",
  "settings.language": "Idioma",
  "settings.language.system": "Sistema",
  "settings.interval": "Intervalo de atualização (segundos)",
  "settings.intervalError": "Informe um número inteiro de {min} a {max}.",
  "settings.save": "Salvar preferências",
  "settings.saved": "Preferências salvas.",
  "settings.session": "Sessão",
  "settings.launch": "Abrir o aplicativo no login",
  "settings.launchHelp": "Apenas abre o aplicativo. Nenhum ajuste é aplicado.",
  "settings.launchDisabled": "A abertura no login está desativada nesta versão.",
  "settings.reminderHelp":
    "Aprove um lembrete de revisão em Predefinições. Somente perfis, limitador, som de inicialização e desligamento da luz do teclado são aceitos.",
  "settings.reminderDisabled":
    "Os lembretes de sessão estão desativados nesta versão.",
  "settings.reminderState":
    "{name} · Lembrete no login {login} · Lembrete ao retomar {resume} · Monitor {monitor}",
  "settings.reminderForget": "Esquecer aprovação e parar lembretes",
  "settings.sessionReload": "Recarregar estado da sessão",
  "settings.about": "Sobre",
  "settings.version": "Versão",
  "settings.aboutText":
    "Central de controle não oficial para notebooks Acer Predator.",
  "settings.recovery": "Orientações de recuperação",
  "settings.recoveryHeld":
    "Interrompa as gravações. Peça a um administrador que verifique o bloqueio e resolva qualquer solicitação pendente. Até o modo Automático das ventoinhas e a parada da calibração estão bloqueados.",
  "settings.capabilities": "Recursos",
  "settings.capabilitySummary": "{available} de {total} disponíveis",
  "settings.capabilityNote":
    "Disponível significa que a interface foi encontrada e permitida por esta versão. Não comprova validação neste hardware.",
  "settings.advanced": "Diagnóstico avançado",
  "settings.advancedHelp":
    "Motivos, estado da integração, mensagens originais e relatório de suporte.",
  "settings.runtime": "Estado da integração",
  "settings.messages": "Mensagens",
  "settings.noMessages": "Nenhum diagnóstico informado.",
  "settings.modeKey": "Tecla de modo",
  "settings.modeKeyHelp":
    "Exige acesso de leitura já existente ao dispositivo Acer EC dedicado. Pressione a tecla de modo durante a observação. Nenhum perfil é solicitado.",
  "settings.observe": "Observar por 3 segundos",
  "settings.observing": "Aguardando a tecla de modo…",
  "settings.observed": "Tecla de modo detectada. Nenhuma ação foi executada.",
  "settings.notObserved": "Nenhum sinal correspondente em três segundos.",
  "settings.report": "Relatório de diagnóstico",
  "settings.reportHelp":
    "O relatório mantém o texto original em inglês para suporte. Revise antes de compartilhar.",
  "settings.copy": "Copiar relatório",
  "settings.copied": "Relatório copiado.",
  "settings.copyFailed":
    "Não foi possível copiar. Selecione o texto do relatório abaixo e copie manualmente.",
  "settings.raw": "Saída bruta do estado",

  "capability.performanceProfile": "Perfil de desempenho",
  "capability.fanMode": "Modo das ventoinhas",
  "capability.fanManual": "Velocidades manuais das ventoinhas",
  "capability.fanCurve": "Controle por curva",
  "capability.fanCurvePreview": "Prévia da curva com uma amostra",
  "capability.lighting": "Iluminação do teclado",
  "capability.lidLighting": "Cor do logotipo da tampa",
  "capability.lightingProbe": "Verificação de dispositivos de iluminação",
  "capability.batteryCalibration": "Calibração da bateria",
  "capability.gpuMux": "MUX da GPU",
  "capability.modeKey": "Observação da tecla de modo",
  "capability.predatorSenseKey": "Leitor da tecla PredatorSense no aplicativo",
  "capability.batteryLimiter": "Limitador de bateria",
  "capability.bootSound": "Som de inicialização",
  "capability.backlightTimeout": "Desligamento da luz do teclado",
  "capability.lcdOverride": "Overdrive do LCD",
  "capability.usbCharging": "Carregamento USB",

  "runtime.internalPanelGpu": "GPU da tela interna",
  "runtime.integrated": "Integrada",
  "runtime.discrete": "Dedicada",
  "runtime.holdStatus": "Bloqueio de gravação no hardware",
  "runtime.hold.clear": "Livre",
  "runtime.hold.held": "Bloqueado",
  "runtime.platformProfileUsable": "Provedor de perfil de plataforma validado",
  "runtime.hotkeyDeviceAvailable": "Identidade e nó HID do Acer EC",
  "runtime.wmiHotkeysAvailable": "Metadados das teclas WMI",
  "runtime.linuwuLoaded": "Módulo Linuwu carregado",
  "runtime.platformProfileAvailable": "Interface de perfil de plataforma",
  "runtime.nitroSenseAvailable": "Interface NitroSense",
  "runtime.predatorSenseAvailable": "Interface PredatorSense",
  "runtime.eneRgbAvailable": "Identidade e nó HID do ENE",
  "runtime.acerRgbAvailable": "Ferramenta Acer RGB",
  "runtime.acerRgbDeviceAvailable": "Dispositivo Acer RGB",
  "runtime.acerRgbdActive": "Serviço acer-rgbd ativo",
  "runtime.damxDaemonActive": "Daemon DAMX ativo",

  "tech.unknown":
    "O sistema retornou uma mensagem que este aplicativo não reconhece.",
  "tech.unsupported": "Este recurso não é compatível com este sistema.",
  "tech.rejected": "A solicitação foi recusada. Nada confirma uma alteração.",
  "tech.hold.unresolved":
    "O resultado de uma alteração anterior no hardware é desconhecido. Interrompa as alterações e solicite a revisão de um administrador.",
  "tech.hold.held":
    "As gravações no hardware estão bloqueadas. Consulte Configurações para ver as etapas de recuperação com um administrador.",
  "tech.hold.unknown":
    "O estado do bloqueio de hardware é desconhecido. Um administrador precisa verificar o estado protegido e qualquer operação anterior.",
  "tech.hold.snapshot":
    "O estado do bloqueio de hardware é desconhecido porque não foi possível ler o sistema.",
  "tech.gated": "Desativado nesta versão até a validação no hardware.",
  "tech.gatedLighting":
    "A iluminação exige uma versão de validação e está desativada nesta.",
  "tech.driverMissing":
    "A interface de driver necessária não foi encontrada.",
  "tech.driverConflict":
    "Foram encontradas duas interfaces de driver em conflito, e nenhuma é usada.",
  "tech.driverIdentity": "Não foi possível verificar a interface do driver.",
  "tech.unreadable": "Não foi possível ler ou validar o valor atual.",
  "tech.readOnly": "O driver oferece este valor somente para leitura.",
  "tech.predatorOnly":
    "O driver oferece este recurso somente pela interface PredatorSense.",
  "tech.keyboardMissing":
    "O controlador de iluminação esperado não foi confirmado.",
  "tech.buttonBlocked":
    "As alterações no botão de iluminação estão bloqueadas. Não há comando seguro verificado para este modelo, e apenas a verificação explícita é oferecida.",
  "tech.accessoryBlocked":
    "O envio ao botão e as animações de acessórios estão bloqueados. A iluminação não informa o resultado visual.",
  "tech.curveBlocked":
    "O controle automático por curva está bloqueado. O driver não tem proteção documentada para restaurar as ventoinhas após falha, suspensão ou reinício.",
  "tech.curveAuthorization":
    "O controle automático por curva está bloqueado. Cada alteração das ventoinhas exige autorização de administrador.",
  "tech.gpuMux":
    "Não existe interface documentada para alternar a GPU neste modelo. O overdrive do LCD não alterna GPUs.",
  "tech.predatorSenseKey":
    "O GNOME Wayland abre o aplicativo quando o atalho XF86Presentation está configurado. A configuração e o acionamento físico da tecla são verificados separadamente.",
  "tech.modeKeyIdentity": "O dispositivo da tecla de modo não foi confirmado.",
  "tech.modeKeyAccess":
    "Esta sessão não consegue ler o dispositivo da tecla de modo.",
  "tech.calibrationActive":
    "Para alterar o limitador, é preciso confirmar que a calibração da bateria está parada.",
  "tech.profileProvider":
    "O provedor de perfis da Acer, o perfil atual ou as opções não foram validados.",
  "tech.profileAc":
    "A troca de perfil exige alimentação pelo carregador confirmada.",
  "tech.profileAutoFans":
    "Confirme antes as ventoinhas em Automático. Quiet e Eco solicitam Automático antes da troca de perfil.",
  "tech.preflight":
    "O ajuste ficou indisponível na verificação final. Atualize antes de tentar novamente.",
  "tech.authorization": "A autorização foi cancelada ou negada.",
  "tech.desktopSessionClosed": "A autorização da sessão terminou. Autorize os controles novamente para continuar.",
  "tech.installation":
    "Os componentes instalados estão ausentes ou não correspondem. Instale versões compatíveis entre si.",
  "tech.response": "O serviço do sistema não retornou uma resposta utilizável.",
  "tech.fanRange":
    "As velocidades manuais precisam estar entre {min}% e {max}%.",

  "tech.calibration.started":
    "Calibração aceita e informada como em andamento. Mantenha o carregador conectado até o fim. O aplicativo não supervisiona o ciclo.",
  "tech.calibration.stopped": "Calibração informada como parada.",
  "tech.calibration.unreadable":
    "Não foi possível ler o estado da calibração.",
  "tech.calibration.running": "A calibração já está em andamento.",
  "tech.calibration.ac":
    "A calibração exige o carregador confirmado durante todo o ciclo.",
  "tech.calibration.limiter": "Desative antes o limitador de bateria.",
  "tech.calibration.limiterUnknown":
    "Não foi possível confirmar que o limitador de bateria está desativado.",
  "tech.calibration.confirm": "A calibração exige confirmação explícita.",

  "tech.probed":
    "{device}: o controlador respondeu à verificação. Nenhuma cor foi enviada e nenhum resultado visual foi verificado.",
  "tech.result.toggle": "{name}: {state}.",
  "tech.result.usb": "Limite do carregamento USB: {level}%.",
  "tech.result.profile":
    "Perfil alterado para {profile}. O driver informa ventoinhas em Automático. Verifique a refrigeração de forma independente.",
  "tech.result.fan":
    "Ajuste das ventoinhas no driver: {mode} (CPU {cpu}%, GPU {gpu}%).",

  "tech.storage.permissions":
    "A pasta de dados do aplicativo tem permissões inseguras. Ela precisa pertencer ao seu usuário, sem acesso de gravação para outros.",
  "tech.storage.access":
    "Não foi possível acessar os dados do aplicativo.",
  "tech.storage.directory":
    "A pasta de dados do aplicativo é inválida ou foi substituída.",
  "tech.storage.file":
    "Um arquivo salvo é inválido ou grande demais. O original foi preservado.",
  "tech.storage.busy":
    "Os dados do aplicativo estão em uso. Tente novamente em instantes.",
  "tech.storage.changed":
    "Os dados do aplicativo mudaram durante a leitura. Tente novamente.",
  "tech.storage.uncertain":
    "A alteração pode ou não ter sido salva. Recarregue e confira antes de tentar novamente.",
  "tech.storage.reloaded":
    "Não foi possível confirmar a alteração. A lista de predefinições foi recarregada. Confira antes de tentar novamente.",
  "tech.storage.linked":
    "Não foi possível confirmar o salvamento, mas há uma predefinição correspondente gravada, e o editor agora aponta para ela.",
  "tech.storage.blocked":
    "Não foi possível confirmar a alteração nem recarregar a lista. Aplicar, salvar e excluir ficam bloqueados até o recarregamento.",

  "tech.preset.stale":
    "A predefinição mudou ou foi excluída. Recarregue e revise antes de continuar.",
  "tech.preset.staleNotice":
    "“{name}” mudou ou foi excluída depois de listada. Nada foi aplicado. Revise a lista recarregada antes de aplicar.",
  "tech.preset.saved": "Predefinição “{name}” salva.",
  "tech.preset.savedNotReloaded":
    "A predefinição “{name}” foi salva, mas não foi possível recarregar a lista. A aplicação fica desativada até o recarregamento.",
  "tech.preset.deleted": "Predefinição excluída.",
  "tech.preset.deletedNotReloaded":
    "Predefinição excluída, mas não foi possível recarregar a lista. A aplicação fica desativada até o recarregamento.",
  "tech.preset.duplicate":
    "Já existe uma predefinição idêntica. Revise a existente.",
  "tech.preset.limit": "O limite de 100 predefinições foi atingido.",
  "tech.preset.missing":
    "A predefinição não foi encontrada. Recarregue a lista.",
  "tech.preset.applied": "{count} de {total} alterações aplicadas.",
  "tech.preset.uncertain":
    "{count} de {total} alterações confirmadas. O resultado das demais é desconhecido. Interrompa e solicite a revisão de um administrador.",
  "tech.preset.unsupported":
    "Indisponível na verificação final. Nenhuma solicitação foi enviada.",
  "tech.preset.skipped": "Ignorado. Nenhuma solicitação foi enviada.",
  "tech.preset.skippedHold":
    "Ignorado porque uma alteração anterior não foi resolvida.",
  "tech.preset.skippedAuthorization":
    "Ignorado porque a autorização foi cancelada ou negada.",
  "tech.preset.skippedFailure":
    "Ignorado porque uma etapa anterior falhou. Revise antes de alterar as ventoinhas.",
  "tech.preset.skippedCurve":
    "Ignorado. A curva é guardada como referência e não controla as ventoinhas.",

  "tech.session.saved":
    "Preferências de sessão salvas. Nenhuma alteração no hardware.",
  "tech.session.login":
    "Login: nada foi alterado. Revise “{name}” em Predefinições e aplique se ainda fizer sentido.",
  "tech.session.resume":
    "Retomada: nada foi alterado. Revise “{name}” em Predefinições e aplique se ainda fizer sentido.",
  "tech.session.skippedHold":
    "Revisão de sessão ignorada. Não foi possível confirmar que o hardware está livre de bloqueio.",
  "tech.session.skippedPreset":
    "Revisão de sessão ignorada. A predefinição aprovada está ausente, mudou ou está indisponível.",
  "tech.session.monitor":
    "O monitoramento de retomada está desligado. Reabra o aplicativo para iniciar uma nova sessão.",
  "tech.session.conflict":
    "As escolhas de sessão mudaram ou não puderam ser lidas. Recarregue e revise.",
  "tech.session.approval":
    "A aprovação exige ajustes disponíveis e hardware sem bloqueio.",
  "tech.session.install":
    "Instale uma versão confiável do aplicativo antes de ativar a abertura no login.",
  "tech.session.otherEntry":
    "Foi encontrada outra entrada de login, que não foi alterada.",

  "tech.curve.limits":
    "Use histerese de 1 a 10 °C, permanência de 5 a 300 s, expiração de 2 a 30 s e temperatura máxima de 75 a 95 °C.",
  "tech.curve.count": "Cada curva precisa ter de {min} a {max} pontos.",
  "tech.curve.range":
    "Os pontos da curva precisam ficar entre {minTemperature} e {maxTemperature} °C e entre {minPercent}% e {maxPercent}%.",
  "tech.curve.order":
    "As temperaturas precisam subir e as velocidades não podem cair.",
  "tech.curve.last": "O último ponto precisa chegar a 100%.",

  "tech.diagnostic.linuwu": "O módulo linuwu_sense não foi detectado.",
  "tech.diagnostic.choices":
    "Nenhuma opção de perfil de plataforma foi encontrada.",
  "tech.diagnostic.damx": "O estado do serviço DAMX é desconhecido.",
  "tech.diagnostic.legacyRgb":
    "O utilitário ou dispositivo legado acer-rgb não foi encontrado.",
  "tech.diagnostic.legacyRgbService":
    "O estado do serviço RGB legado é desconhecido.",
  "tech.diagnostic.fans":
    "Nenhum canal de ventoinha legível foi encontrado.",
  "tech.diagnostic.cpuTemperature": "Temperatura da CPU indisponível.",
  "tech.diagnostic.gpuTemperature": "Temperatura da GPU indisponível.",
  "tech.diagnostic.rootStorage":
    "Capacidade do volume do sistema indisponível.",
  "tech.diagnostic.calibrationAc":
    "A calibração aparece em andamento sem o carregador confirmado. Reconecte-o ou pare a calibração explicitamente.",

  "tech.recovery.stop":
    "Interrompa as solicitações de hardware em todos os aplicativos. Não repita a solicitação que falhou nem aplique uma predefinição de novo.",
  "tech.recovery.record":
    "Anote o erro, o recurso, o valor solicitado, os resultados da predefinição e o horário.",
  "tech.recovery.administrator":
    "Peça a um administrador que siga a revisão em docs/backend-control.md. Este aplicativo não consegue remover o bloqueio.",
  "tech.recovery.reopen":
    "Após a revisão documentada, reabra o aplicativo, atualize e faça qualquer nova alteração como uma decisão nova.",
  "tech.recovery.fanHeld":
    "O driver informa ventoinhas em CPU {cpu}% e GPU {gpu}%. O bloqueio também impede a volta para Automático. O administrador deve usar o procedimento de restauração preparado antes da sessão e depois resolver o bloqueio.",
  "tech.recovery.fanUnreadable":
    "Não foi possível ler o ajuste das ventoinhas. Considere que ele pode estar em manual até que um administrador confirme.",
  "tech.recovery.fanRemains":
    "O ajuste {mode} das ventoinhas (CPU {cpu}%, GPU {gpu}%) está ativo e sem supervisão. Escolha Automático para devolver o controle ao firmware.",
  "tech.recovery.calibration":
    "A calibração da bateria aparece em andamento. Mantenha o carregador conectado até o fim ou pare-a explicitamente.",
  "tech.recovery.calibrationHeld":
    "Parar a calibração também depende da resolução do bloqueio.",
};
