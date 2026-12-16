import type { Dictionary } from "./en-us.dictionary.ts";

export const esES: Dictionary = {
  "common.notAvailable": "No disponible",
  "common.notReported": "Sin datos.",
  "common.yes": "Sí",
  "common.no": "No",
  "common.unknown": "Desconocido",
  "common.on": "activado",
  "common.off": "desactivado",
  "common.enabled": "Activado",
  "common.disabled": "Desactivado",
  "common.available": "Disponible",
  "common.unavailable": "No disponible",
  "common.automatic": "Automático",
  "common.retry": "Reintentar",
  "common.retrying": "Reintentando…",
  "common.refresh": "Actualizar",
  "common.refreshing": "Actualizando…",
  "common.dismiss": "Descartar",
  "common.cancel": "Cancelar",
  "common.applying": "Aplicando…",
  "common.applied": "Aplicado",
  "common.saving": "Guardando…",
  "common.readOnly": "Solo lectura",
  "common.originalMessage": "Mensaje original",
  "common.color": "Color",
  "common.brightness": "Brillo",

  "nav.label": "Navegación principal",
  "nav.dashboard": "Resumen",
  "nav.performance": "Rendimiento",
  "nav.lighting": "Iluminación",
  "nav.power": "Energía",
  "nav.presets": "Preajustes",
  "nav.settings": "Ajustes",

  "shell.status": "Estado de la aplicación",
  "shell.live": "Datos en directo",
  "shell.stale": "Datos desactualizados",
  "shell.offline": "Sin datos",
  "shell.reading": "Leyendo…",
  "shell.device": "Dispositivo actual",
  "shell.modelUnknown": "Modelo no disponible",
  "shell.osUnknown": "Sistema no disponible",
  "shell.profileUnknown": "Perfil no disponible",

  "snapshot.error": "No se puede leer el estado del sistema",
  "snapshot.stale":
    "Se muestran los últimos valores conocidos. Los controles permanecen desactivados hasta que una lectura funcione.",
  "snapshot.loading": "Leyendo el estado del sistema…",

  "hold.title": "Los controles de hardware están bloqueados.",
  "hold.guidance":
    "No lo intentes de nuevo. El estado del bloqueo puede ser desconocido, o una operación anterior puede seguir pendiente o haber terminado. Esto no indica que se haya escrito nada. Consulta Ajustes y solicita la revisión de un administrador.",

  "feedback.confirmed": "{name}: {state}. Confirmado con una nueva lectura.",
  "feedback.different":
    "{name}: la solicitud se aceptó, pero el sistema sigue indicando {state}.",
  "feedback.unreadable":
    "{name}: la solicitud se aceptó, pero no se pudo leer el estado actual.",

  "dashboard.usedMemory": "Memoria en uso",
  "profile.eco": "Eco",
  "profile.quiet": "Silencioso",
  "profile.balanced": "Equilibrado",
  "profile.performance": "Rendimiento",
  "profile.turbo": "Turbo",
  "lighting.raw": "Estado de iluminación reportado",
  "lighting.zonesEffects": "Zonas y efectos",
  "lighting.chooseZone": "Elige una zona",
  "lighting.chooseEffect": "Elige un efecto",
  "presets.confirmApply": "¿Aplicar el ajuste preestablecido «{name}»?",
  "profile.confirm":
    "¿Aplicar {profile}? Quiet y Eco solicitan ventiladores en Automático antes de cambiar de perfil, aunque el cambio falle. Mantén el cargador conectado. Confirma que supervisas la refrigeración y que puedes restaurar el modo Automático de forma independiente.",
  "profile.eco.description": "Más autonomía de batería y menos ruido.",
  "profile.quiet.description": "Funcionamiento silencioso para tareas ligeras.",
  "profile.balanced.description": "Equilibrio entre rendimiento y ruido.",
  "profile.performance.description":
    "Más rendimiento para aplicaciones exigentes.",
  "profile.turbo.description": "Rendimiento máximo para cargas pesadas.",
  "profile.other.description": "Perfil indicado por el sistema.",

  "metric.temperature": "Temperatura",
  "metric.load": "Uso",
  "metric.frequency": "Frecuencia",
  "metric.power": "Consumo",
  "metric.cpuPowerBusy": "N/D · controles ocupados",
  "settings.controlsBusy": "Los controles de sesión están ocupados",
  "settings.controlsWaiting": "Esperando autorización de administrador…",
  "metric.cpuPowerLocked": "N/D · autorice los controles",
  "metric.cpuEnergyUnavailable": "N/D · lectura del paquete no disponible",
  "settings.controlsActive": "Controles de sesión autorizados",
  "settings.controlsClosed": "Los controles de sesión requieren autorización",
  "settings.authorizeControls": "Autorizar controles y potencia de CPU",
  "metric.coreClock": "Reloj del núcleo",
  "metric.memoryClock": "Reloj de memoria",
  "metric.videoMemory": "Memoria de vídeo",
  "metric.memory": "Memoria",
  "metric.usedOfTotal": "{used} de {total}",
  "metric.battery": "Batería",

  "dashboard.description": "Información del sistema y telemetría en directo.",
  "dashboard.cpu": "Procesador",
  "dashboard.gpu": "Gráficos",
  "dashboard.device": "Dispositivo",
  "dashboard.energy": "Energía y refrigeración",
  "dashboard.runtime": "Integración",
  "dashboard.system": "Sistema",
  "dashboard.kernel": "Kernel",
  "dashboard.bios": "BIOS",
  "dashboard.totalMemory": "Memoria instalada",
  "dashboard.activeProfile": "Perfil activo",
  "dashboard.ac": "Cargador",
  "dashboard.acConnected": "Conectado",
  "dashboard.acDisconnected": "Desconectado",
  "dashboard.noFans": "No se detectaron ventiladores.",
  "dashboard.linuwu": "Módulo Linuwu",
  "dashboard.loaded": "Cargado",
  "dashboard.notLoaded": "No cargado",
  "dashboard.platformProfile": "Perfil de plataforma",
  "dashboard.senseInterface": "Interfaz Sense",
  "dashboard.conflict": "Conflicto",
  "dashboard.missing": "Ausente",

  "storage.title": "Almacenamiento",
  "storage.total": "Capacidad total de las unidades: {total}",
  "storage.unknownDrive": "Unidad sin identificar",
  "storage.mounted": "Montado",
  "storage.unmounted": "No montado",
  "storage.usage": "{used} en uso · {free} libres",
  "storage.noVolumes": "No se indicaron volúmenes en esta unidad.",
  "storage.physical": "Capacidad física {size}",
  "storage.partial": "Parcial",
  "storage.measuredArea": "Área medida: {size}",
  "storage.usedLabel": "En uso",
  "storage.freeLabel": "Libre",
  "storage.rootVolume": "Volumen del sistema",
  "storage.rootOnly":
    "Solo se indicó el volumen del sistema. La lista de unidades no está disponible.",

  "performance.description":
    "Mantén el cargador conectado. Quiet y Eco solicitan ventiladores en Automático antes de cambiar de perfil.",
  "performance.profiles": "Perfiles de rendimiento",
  "performance.noProfiles": "No se indicaron perfiles de rendimiento.",
  "performance.apply": "Aplicar el perfil {profile}",
  "performance.applying": "Aplicando el perfil {profile}",
  "performance.active": "El perfil {profile} está activo",
  "performance.load": "CPU y GPU",
  "performance.cooling": "Refrigeración",
  "performance.manual": "Velocidades manuales",
  "performance.fanSetting": "Ajuste del controlador",
  "performance.fanPair": "CPU {cpu}% · GPU {gpu}%",
  "performance.cpuFan": "Ventilador de la CPU",
  "performance.gpuFan": "Ventilador de la GPU",
  "performance.setManual": "Fijar velocidades manuales",
  "performance.manualWarning":
    "Las velocidades manuales pueden persistir. Prepara antes una recuperación independiente y vuelve a Automático al terminar. Un bloqueo también impide el modo Automático.",

  "fanMode.auto": "Automático",
  "fanMode.max": "Máximo",
  "fanMode.manual": "Manual",

  "curve.title": "Curva de ventiladores (solo configuración)",
  "curve.help":
    "La curva guardada no controla los ventiladores. La vista previa evalúa una muestra sin cambiar las velocidades. Usa de 2 a 8 temperaturas ascendentes por ventilador, con velocidades que nunca bajen y terminen en 100%.",
  "curve.cpu": "Curva de la CPU",
  "curve.gpu": "Curva de la GPU",
  "curve.temperature": "°C",
  "curve.percent": "Ventilador %",
  "curve.remove": "Quitar",
  "curve.add": "Añadir punto",
  "curve.save": "Guardar curva",
  "curve.preview": "Probar una muestra",
  "curve.reload": "Recargar la curva guardada",
  "curve.hysteresis": "Histéresis (°C)",
  "curve.dwell": "Permanencia mínima (segundos)",
  "curve.staleAfter": "La muestra caduca tras (segundos)",
  "curve.maximum": "Temperatura máxima (°C)",
  "curve.saved": "Curva guardada. No controla los ventiladores.",
  "curve.previewResult": "Solo vista previa: {value}. No se cambió nada.",
  "curve.previewHalted":
    "Vista previa detenida. Revisa el bloqueo de hardware en Ajustes.",

  "lighting.description":
    "Colores y efectos del teclado, logotipo de la tapa y comprobación de dispositivos.",
  "lighting.unavailable":
    "Algunos controles de iluminación no están disponibles",
  "lighting.keyboard": "Teclado",
  "lighting.hardwareBrightness": "Brillo del hardware",
  "lighting.hexColor": "Color hexadecimal (#RRGGBB)",
  "lighting.invalidHex": "Introduce un color en formato #RRGGBB.",
  "lighting.hue": "Matiz",
  "lighting.saturation": "Saturación",
  "lighting.value": "Valor",
  "lighting.vivid": "Intensificar",
  "lighting.undoVivid": "Deshacer",
  "lighting.swatches": "Paleta de colores",
  "lighting.swatch.red": "Rojo",
  "lighting.swatch.green": "Verde",
  "lighting.swatch.blue": "Azul",
  "lighting.swatch.white": "Blanco",
  "lighting.swatch.cyan": "Cian",
  "lighting.swatch.magenta": "Magenta",
  "lighting.swatch.yellow": "Amarillo",
  "lighting.swatch.purple": "Morado",
  "lighting.mode": "Tipo de iluminación",
  "lighting.mode.static": "Color único",
  "lighting.mode.zones": "Por zona",
  "lighting.mode.effects": "Efectos",
  "lighting.zone": "Zona",
  "lighting.zoneName": "Zona {zone}",
  "lighting.effect": "Efecto",
  "lighting.speed": "Velocidad",
  "lighting.direction": "Dirección de la onda",
  "lighting.directionName": "Dirección {direction}",
  "lighting.applyStatic": "Aplicar a todo el teclado",
  "lighting.applyZone": "Aplicar a la zona {zone}",
  "lighting.applyEffect": "Aplicar {effect}",
  "lighting.noZones": "Esta versión no ofrece zonas.",
  "lighting.noEffects": "Esta versión no ofrece efectos.",
  "lighting.noKeyboard": "No se detectó un teclado controlable.",
  "lighting.draftNote":
    "Vista previa de tu selección. El dispositivo no indica su iluminación actual.",
  "lighting.cover": "Logotipo de la tapa",
  "lighting.button": "Botón de iluminación",
  "lighting.staticOnly": "Color único",
  "lighting.probeOnly": "Solo comprobación",
  "lighting.applyTo": "Aplicar a: {device}",
  "lighting.probe": "Comprobar: {device}",
  "lighting.probeHelp":
    "La comprobación requiere autorización. Selecciona el destino y revisa la respuesta, sin enviar ningún color.",
  "lighting.noDevices": "No se detectaron dispositivos de iluminación.",
  "lighting.lastRequested": "Última solicitud de la aplicación (sin verificar) · {color} · {brightness}",
  "lighting.currentUnknown": "Iluminación actual desconocida",
  "lighting.accepted":
    "El dispositivo aceptó la solicitud. El resultado visual no está verificado; compruébalo en el dispositivo.",

  "device.keyboard": "Teclado",
  "device.lid": "Logotipo de la tapa",
  "device.button": "Botón de iluminación",

  "effect.breathing": "Respiración",
  "effect.neon": "Neón",
  "effect.wave": "Onda",
  "effect.zoom": "Zoom",
  "effect.meteor": "Meteoro",
  "effect.twinkling": "Centelleo",

  "setting.performanceProfile": "Perfil de rendimiento",
  "setting.fanMode": "Modo de ventiladores",
  "setting.batteryLimiter": "Limitador de batería",
  "setting.batteryLimiter.description":
    "Limita la carga para ayudar a conservar la batería.",
  "setting.bootSound": "Sonido de inicio",
  "setting.bootSound.description":
    "Reproduce el sonido del firmware al encender el portátil.",
  "setting.backlightTimeout": "Apagado de la luz del teclado",
  "setting.backlightTimeout.description":
    "Apaga la luz del teclado cuando está inactivo.",
  "setting.lcdOverride": "Overdrive del LCD",
  "setting.lcdOverride.description":
    "Ajuste de respuesta de la pantalla realizado por el firmware.",
  "setting.usbCharging": "Carga USB",
  "setting.usbCharging.description":
    "Carga dispositivos USB con el portátil apagado, hasta un nivel de batería.",

  "power.description": "Estado de la batería y ajustes de energía del firmware.",
  "power.currentState": "Estado actual",
  "power.pending": "Esperando autorización y confirmación…",
  "power.usbLevel": "Hasta {level}%",
  "power.usbOff": "Desactivado",
  "power.enable": "Activar",
  "power.disable": "Desactivar",
  "power.calibration": "Calibración de la batería",
  "power.calibration.running": "En curso",
  "power.calibration.idle": "Detenida",
  "power.calibration.help":
    "Mantén el cargador conectado durante todo el ciclo. La aplicación no lo supervisa. Para iniciarlo hay que confirmar la alimentación y desactivar el limitador.",
  "power.calibration.consent": "Lo entiendo y quiero iniciar un ciclo completo.",
  "power.calibration.start": "Iniciar calibración",
  "power.calibration.stop": "Detener calibración",

  "presets.description":
    "Guarda grupos de ajustes y aplícalos cuando quieras.",
  "presets.saved": "Preajustes guardados",
  "presets.new": "Nuevo preajuste",
  "presets.edit": "Editar preajuste",
  "presets.loading": "Cargando preajustes…",
  "presets.empty": "Aún no hay preajustes guardados.",
  "presets.listStale":
    "Esta lista puede estar desactualizada. No se puede aplicar hasta que se recargue.",
  "presets.unconfirmed":
    "El último cambio no está confirmado. Guardar y eliminar quedan bloqueados hasta que se recargue la lista.",
  "presets.apply": "Aplicar",
  "presets.applySupported": "Aplicar ajustes compatibles",
  "presets.applyNamed": "{action}: preajuste {name}",
  "presets.editAction": "Editar",
  "presets.editNamed": "Editar el preajuste {name}",
  "presets.delete": "Eliminar",
  "presets.deleteNamed": "Eliminar el preajuste {name}",
  "presets.deleting": "Eliminando…",
  "presets.confirmDelete": "Confirmar eliminación",
  "presets.changed": "Ha cambiado desde la última vez que lo viste.",
  "presets.reviewed": "Ya lo he revisado",
  "presets.reviewNamed": "Confirmar la revisión del preajuste {name}",
  "presets.partial":
    "Compatibilidad parcial. No disponible ahora: {features}.",
  "presets.unsupported":
    "No se puede aplicar nada. No disponible ahora: {features}.",
  "presets.reminder": "Recordatorio de sesión",
  "presets.reminderHelp":
    "Sustituye el recordatorio actual por este preajuste exacto. Nada se aplica automáticamente. El recordatorio de inicio de sesión requiere abrir la aplicación al iniciar sesión, en Ajustes. El de reanudación requiere mantener la aplicación abierta.",
  "presets.reminderLogin": "Solo al iniciar sesión",
  "presets.reminderResume": "Solo al reanudar",
  "presets.reminderBoth": "Ambos",
  "presets.lastApply": "Última aplicación",
  "presets.dismissReport": "Descartar informe",
  "presets.outcome.applied": "Aplicado",
  "presets.outcome.unsupported": "No compatible",
  "presets.outcome.unknown": "Resultado desconocido",
  "presets.outcome.skipped": "Omitido",
  "presets.outcome.failed": "Error",
  "presets.name": "Nombre",
  "presets.save": "Guardar preajuste",
  "presets.clear": "Limpiar",
  "presets.cancelEdit": "Cancelar edición",
  "presets.unchanged": "No cambiar",
  "presets.notAvailable": "{value} (no disponible ahora)",
  "presets.section.performance": "Rendimiento y refrigeración",
  "presets.section.lighting": "Iluminación",
  "presets.section.power": "Energía",
  "presets.manualPair": "Par manual",
  "presets.copyCurve": "Copiar curva (solo configuración)",
  "presets.keyboardEffect": "Efecto del teclado",
  "presets.effectSpeed": "Velocidad del efecto",
  "presets.noteUnavailable": "No disponible ahora",
  "presets.noteWholeKeyboard": "Todo el teclado",
  "presets.zoneRow": "Zona {zone} del teclado",
  "presets.colorOf": "Color: {name}",
  "presets.brightnessOf": "Brillo: {name}",
  "presets.manualWarning":
    "Las velocidades manuales pueden persistir. Prepara una recuperación independiente antes de aplicar.",
  "presets.error.name": "Escribe un nombre para el preajuste.",
  "presets.error.length": "Usa como máximo {limit} caracteres en el nombre.",
  "presets.error.control": "Quita los caracteres de control del nombre.",
  "presets.error.fan":
    "Elige un modo de ventiladores, un par manual o una curva guardada.",
  "presets.error.lighting":
    "Elige un color único para el teclado, zonas o un solo efecto.",
  "presets.error.empty": "Elige al menos un ajuste que cambiar.",
  "presets.part.none": "Sin ajustes",
  "presets.part.profile": "Perfil {profile}",
  "presets.part.fanMode": "Ventiladores en {mode}",
  "presets.part.light": "{name} {color} al {brightness}%",
  "presets.part.toggle": "{name} {state}",
  "presets.part.usb": "Carga USB hasta {level}%",
  "presets.part.manual":
    "Manual CPU {cpu}% GPU {gpu}%. Puede persistir. Prepara una recuperación independiente antes de aplicar.",
  "presets.part.curve": "Curva (solo configuración) {curve}",
  "presets.part.effect":
    "Teclado {effect} {color} al {brightness}%, velocidad {speed}, dirección {direction}",
  "presets.curveSummary":
    "CPU {cpu} GPU {gpu} · histéresis {hysteresis}°C, permanencia {dwell}s, caducidad {stale}s, máxima {maximum}°C",

  "feature.profile": "perfil de rendimiento",
  "feature.fanMode": "modo de ventiladores",
  "feature.fanManual": "ventiladores en manual",
  "feature.fanCurve": "curva (solo configuración)",
  "feature.batteryLimiter": "limitador de batería",
  "feature.bootSound": "sonido de inicio",
  "feature.backlightTimeout": "apagado de la luz del teclado",
  "feature.lcdOverride": "overdrive del LCD",
  "feature.usbCharging": "carga USB",
  "feature.keyboard": "iluminación del teclado",
  "feature.lid": "iluminación del logotipo de la tapa",
  "feature.lighting": "iluminación de {device}",
  "feature.zone": "Zona {zone}",
  "feature.effect": "efecto {effect}",

  "settings.description": "Preferencias, sesión y diagnóstico.",
  "settings.preferences": "Preferencias",
  "settings.language": "Idioma",
  "settings.language.system": "Sistema",
  "settings.interval": "Intervalo de actualización (segundos)",
  "settings.intervalError": "Escribe un número entero de {min} a {max}.",
  "settings.save": "Guardar preferencias",
  "settings.saved": "Preferencias guardadas.",
  "settings.session": "Sesión",
  "settings.launch": "Abrir la aplicación al iniciar sesión",
  "settings.launchHelp":
    "Solo abre la aplicación. No se aplica ningún ajuste.",
  "settings.launchDisabled":
    "La apertura al iniciar sesión está desactivada en esta versión.",
  "settings.reminderHelp":
    "Aprueba un recordatorio de revisión en Preajustes. Solo se admiten perfiles, limitador, sonido de inicio y apagado de la luz del teclado.",
  "settings.reminderDisabled":
    "Los recordatorios de sesión están desactivados en esta versión.",
  "settings.reminderState":
    "{name} · Recordatorio al iniciar sesión {login} · Recordatorio al reanudar {resume} · Monitor {monitor}",
  "settings.reminderForget": "Olvidar la aprobación y detener recordatorios",
  "settings.sessionReload": "Recargar el estado de la sesión",
  "settings.about": "Acerca de",
  "settings.version": "Versión",
  "settings.aboutText":
    "Centro de control no oficial para portátiles Acer Predator.",
  "settings.recovery": "Guía de recuperación",
  "settings.recoveryHeld":
    "Detén las escrituras. Pide a un administrador que verifique el bloqueo y resuelva cualquier solicitud pendiente. Incluso el modo Automático de los ventiladores y la detención de la calibración están bloqueados.",
  "settings.capabilities": "Funciones",
  "settings.capabilitySummary": "{available} de {total} disponibles",
  "settings.capabilityNote":
    "Disponible significa que la interfaz se encontró y que esta versión la permite. No demuestra su validación en este hardware.",
  "settings.advanced": "Diagnóstico avanzado",
  "settings.advancedHelp":
    "Motivos, estado de la integración, mensajes originales e informe de soporte.",
  "settings.runtime": "Estado de la integración",
  "settings.messages": "Mensajes",
  "settings.noMessages": "No hay diagnósticos.",
  "settings.modeKey": "Tecla de modo",
  "settings.modeKeyHelp":
    "Requiere acceso de lectura ya existente al dispositivo Acer EC dedicado. Pulsa la tecla de modo durante la observación. No se solicita ningún perfil.",
  "settings.observe": "Observar durante 3 segundos",
  "settings.observing": "Esperando la tecla de modo…",
  "settings.observed": "Tecla de modo detectada. No se realizó ninguna acción.",
  "settings.notObserved": "No hubo ninguna señal coincidente en tres segundos.",
  "settings.report": "Informe de diagnóstico",
  "settings.reportHelp":
    "El informe conserva el texto original en inglés para soporte. Revísalo antes de compartirlo.",
  "settings.copy": "Copiar informe",
  "settings.copied": "Informe copiado.",
  "settings.copyFailed":
    "No se pudo copiar. Selecciona el texto del informe y cópialo manualmente.",
  "settings.raw": "Salida de estado sin procesar",

  "capability.performanceProfile": "Perfil de rendimiento",
  "capability.fanMode": "Modo de ventiladores",
  "capability.fanManual": "Velocidades manuales de ventiladores",
  "capability.fanCurve": "Control por curva",
  "capability.fanCurvePreview": "Vista previa de la curva con una muestra",
  "capability.lighting": "Iluminación del teclado",
  "capability.lidLighting": "Color del logotipo de la tapa",
  "capability.lightingProbe": "Comprobación de dispositivos de iluminación",
  "capability.batteryCalibration": "Calibración de la batería",
  "capability.gpuMux": "MUX de la GPU",
  "capability.modeKey": "Observación de la tecla de modo",
  "capability.predatorSenseKey": "Lector de la tecla PredatorSense en la aplicación",
  "capability.batteryLimiter": "Limitador de batería",
  "capability.bootSound": "Sonido de inicio",
  "capability.backlightTimeout": "Apagado de la luz del teclado",
  "capability.lcdOverride": "Overdrive del LCD",
  "capability.usbCharging": "Carga USB",

  "runtime.internalPanelGpu": "GPU de la pantalla interna",
  "runtime.integrated": "Integrada",
  "runtime.discrete": "Dedicada",
  "runtime.holdStatus": "Bloqueo de escritura en el hardware",
  "runtime.hold.clear": "Libre",
  "runtime.hold.held": "Bloqueado",
  "runtime.platformProfileUsable":
    "Proveedor de perfil de plataforma validado",
  "runtime.hotkeyDeviceAvailable": "Identidad y nodo HID de Acer EC",
  "runtime.wmiHotkeysAvailable": "Metadatos de teclas WMI",
  "runtime.linuwuLoaded": "Módulo Linuwu cargado",
  "runtime.platformProfileAvailable": "Interfaz de perfil de plataforma",
  "runtime.nitroSenseAvailable": "Interfaz NitroSense",
  "runtime.predatorSenseAvailable": "Interfaz PredatorSense",
  "runtime.eneRgbAvailable": "Identidad y nodo HID de ENE",
  "runtime.acerRgbAvailable": "Herramienta Acer RGB",
  "runtime.acerRgbDeviceAvailable": "Dispositivo Acer RGB",
  "runtime.acerRgbdActive": "Servicio acer-rgbd activo",
  "runtime.damxDaemonActive": "Daemon DAMX activo",

  "tech.unknown":
    "El sistema devolvió un mensaje que esta aplicación no reconoce.",
  "tech.unsupported": "Esta función no es compatible con este sistema.",
  "tech.rejected":
    "La solicitud se rechazó. Nada confirma que haya habido un cambio.",
  "tech.hold.unresolved":
    "Se desconoce el resultado de un cambio anterior en el hardware. Detén los cambios y solicita la revisión de un administrador.",
  "tech.hold.held":
    "Las escrituras en el hardware están bloqueadas. Consulta en Ajustes los pasos de recuperación con un administrador.",
  "tech.hold.unknown":
    "Se desconoce el estado del bloqueo de hardware. Un administrador debe verificar el estado protegido y cualquier operación anterior.",
  "tech.hold.snapshot":
    "Se desconoce el estado del bloqueo de hardware porque no se pudo leer el sistema.",
  "tech.gated":
    "Desactivado en esta versión hasta su validación en el hardware.",
  "tech.gatedLighting":
    "La iluminación requiere una versión de validación y está desactivada en esta.",
  "tech.driverMissing":
    "No se encontró la interfaz de controlador necesaria.",
  "tech.driverConflict":
    "Se encontraron dos interfaces de controlador en conflicto y no se usa ninguna.",
  "tech.driverIdentity": "No se pudo verificar la interfaz del controlador.",
  "tech.unreadable": "No se pudo leer o validar el valor actual.",
  "tech.readOnly": "El controlador ofrece este valor solo para lectura.",
  "tech.predatorOnly":
    "El controlador solo ofrece esta función mediante la interfaz PredatorSense.",
  "tech.keyboardMissing":
    "No se confirmó el controlador de iluminación esperado.",
  "tech.buttonBlocked":
    "Los cambios en el botón de iluminación están bloqueados. No hay un comando seguro verificado para este modelo, por lo que solo se ofrece la comprobación explícita.",
  "tech.accessoryBlocked":
    "El envío al botón y las animaciones de accesorios están bloqueados. La iluminación no informa del resultado visual.",
  "tech.curveBlocked":
    "El control automático por curva está bloqueado. El controlador no tiene una protección documentada que restaure los ventiladores tras un fallo, una suspensión o un reinicio.",
  "tech.curveAuthorization":
    "El control automático por curva está bloqueado. Cada cambio de los ventiladores requiere autorización de administrador.",
  "tech.gpuMux":
    "No existe una interfaz documentada para cambiar de GPU en este modelo. El overdrive del LCD no cambia de GPU.",
  "tech.predatorSenseKey":
    "GNOME Wayland abre la aplicación cuando el atajo XF86Presentation está configurado. La configuración y la pulsación física se verifican por separado.",
  "tech.modeKeyIdentity": "No se confirmó el dispositivo de la tecla de modo.",
  "tech.modeKeyAccess":
    "Esta sesión no puede leer el dispositivo de la tecla de modo.",
  "tech.calibrationActive":
    "Para cambiar el limitador hay que confirmar que la calibración de la batería está detenida.",
  "tech.profileProvider":
    "No se validaron el proveedor de perfiles de Acer, el perfil actual o las opciones.",
  "tech.profileAc":
    "Los cambios de perfil requieren alimentación del cargador confirmada.",
  "tech.profileAutoFans":
    "Confirma antes los ventiladores en Automático. Quiet y Eco solicitan Automático antes de cambiar de perfil.",
  "tech.preflight":
    "El ajuste dejó de estar disponible en la comprobación final. Actualiza antes de volver a intentarlo.",
  "tech.authorization": "La autorización se canceló o se denegó.",
  "tech.desktopSessionClosed": "La autorización de la sesión terminó. Vuelve a autorizar los controles para continuar.",
  "tech.installation":
    "Los componentes instalados faltan o no coinciden. Instala versiones compatibles entre sí.",
  "tech.response":
    "El servicio del sistema no devolvió una respuesta utilizable.",
  "tech.fanRange":
    "Las velocidades manuales deben estar entre {min}% y {max}%.",

  "tech.calibration.started":
    "Calibración aceptada e indicada como en curso. Mantén el cargador conectado hasta que termine. La aplicación no supervisa el ciclo.",
  "tech.calibration.stopped": "La calibración figura como detenida.",
  "tech.calibration.unreadable":
    "No se pudo leer el estado de la calibración.",
  "tech.calibration.running": "La calibración ya está en curso.",
  "tech.calibration.ac":
    "La calibración requiere el cargador confirmado durante todo el ciclo.",
  "tech.calibration.limiter": "Desactiva antes el limitador de batería.",
  "tech.calibration.limiterUnknown":
    "No se pudo confirmar que el limitador de batería esté desactivado.",
  "tech.calibration.confirm": "La calibración requiere confirmación explícita.",

  "tech.probed":
    "{device}: el controlador respondió a la comprobación. No se envió ningún color ni se verificó ningún resultado visual.",
  "tech.result.toggle": "{name}: {state}.",
  "tech.result.usb": "Umbral de carga USB: {level}%.",
  "tech.result.profile":
    "Perfil cambiado a {profile}. El controlador indica ventiladores en Automático. Verifica la refrigeración de forma independiente.",
  "tech.result.fan":
    "Ajuste de ventiladores del controlador: {mode} (CPU {cpu}%, GPU {gpu}%).",

  "tech.storage.permissions":
    "La carpeta de datos de la aplicación tiene permisos inseguros. Debe pertenecer a tu usuario, sin acceso de escritura para otros.",
  "tech.storage.access": "No se pudo acceder a los datos de la aplicación.",
  "tech.storage.directory":
    "La carpeta de datos de la aplicación no es válida o fue sustituida.",
  "tech.storage.file":
    "Un archivo guardado no es válido o es demasiado grande. Se conservó el original.",
  "tech.storage.busy":
    "Los datos de la aplicación están ocupados. Inténtalo de nuevo en breve.",
  "tech.storage.changed":
    "Los datos de la aplicación cambiaron durante la lectura. Inténtalo de nuevo.",
  "tech.storage.uncertain":
    "Puede que el cambio se haya guardado o no. Recarga y compruébalo antes de volver a intentarlo.",
  "tech.storage.reloaded":
    "No se pudo confirmar el cambio. Se recargó la lista de preajustes. Compruébala antes de volver a intentarlo.",
  "tech.storage.linked":
    "No se pudo confirmar el guardado, pero hay un preajuste coincidente almacenado y el editor ahora apunta a él.",
  "tech.storage.blocked":
    "No se pudo confirmar el cambio ni recargar la lista. Aplicar, guardar y eliminar quedan bloqueados hasta que se recargue.",

  "tech.preset.stale":
    "El preajuste cambió o se eliminó. Recarga y revísalo antes de continuar.",
  "tech.preset.staleNotice":
    "“{name}” cambió o se eliminó después de mostrarse en la lista. No se aplicó nada. Revisa la lista recargada antes de aplicar.",
  "tech.preset.saved": "Preajuste “{name}” guardado.",
  "tech.preset.savedNotReloaded":
    "El preajuste “{name}” se guardó, pero no se pudo recargar la lista. No se puede aplicar hasta que se recargue.",
  "tech.preset.deleted": "Preajuste eliminado.",
  "tech.preset.deletedNotReloaded":
    "Preajuste eliminado, pero no se pudo recargar la lista. No se puede aplicar hasta que se recargue.",
  "tech.preset.duplicate":
    "Ya hay un preajuste idéntico guardado. Revisa el existente.",
  "tech.preset.limit": "Se alcanzó el límite de 100 preajustes.",
  "tech.preset.missing": "No se encontró el preajuste. Recarga la lista.",
  "tech.preset.applied": "{count} de {total} cambios aplicados.",
  "tech.preset.uncertain":
    "{count} de {total} cambios confirmados. Se desconoce el resultado del resto. Detente y solicita la revisión de un administrador.",
  "tech.preset.unsupported":
    "No disponible en la comprobación final. No se envió ninguna solicitud.",
  "tech.preset.skipped": "Omitido. No se envió ninguna solicitud.",
  "tech.preset.skippedHold":
    "Omitido porque un cambio anterior está sin resolver.",
  "tech.preset.skippedAuthorization":
    "Omitido porque la autorización se canceló o se denegó.",
  "tech.preset.skippedFailure":
    "Omitido porque falló un paso anterior. Revísalo antes de cambiar los ventiladores.",
  "tech.preset.skippedCurve":
    "Omitido. La curva se guarda como referencia y no controla los ventiladores.",

  "tech.session.saved":
    "Preferencias de sesión guardadas. Sin cambios en el hardware.",
  "tech.session.login":
    "Inicio de sesión: no se cambió nada. Revisa “{name}” en Preajustes y aplícalo si sigue siendo adecuado.",
  "tech.session.resume":
    "Reanudación: no se cambió nada. Revisa “{name}” en Preajustes y aplícalo si sigue siendo adecuado.",
  "tech.session.skippedHold":
    "Revisión de sesión omitida. No se puede confirmar que el hardware esté libre de bloqueos.",
  "tech.session.skippedPreset":
    "Revisión de sesión omitida. El preajuste aprobado falta, cambió o no está disponible.",
  "tech.session.monitor":
    "La supervisión de reanudación está desactivada. Vuelve a abrir la aplicación para iniciar una nueva sesión.",
  "tech.session.conflict":
    "Las opciones de sesión cambiaron o no se pudieron leer. Recárgalas y revísalas.",
  "tech.session.approval":
    "La aprobación requiere ajustes disponibles y hardware sin bloqueos.",
  "tech.session.install":
    "Instala una versión de confianza de la aplicación antes de activar la apertura al iniciar sesión.",
  "tech.session.otherEntry":
    "Se encontró otra entrada de inicio de sesión y no se modificó.",

  "tech.curve.limits":
    "Usa histéresis de 1 a 10 °C, permanencia de 5 a 300 s, caducidad de 2 a 30 s y temperatura máxima de 75 a 95 °C.",
  "tech.curve.count": "Cada curva necesita de {min} a {max} puntos.",
  "tech.curve.range":
    "Los puntos de la curva deben estar entre {minTemperature} y {maxTemperature} °C y entre {minPercent}% y {maxPercent}%.",
  "tech.curve.order":
    "Las temperaturas deben subir y las velocidades no pueden bajar.",
  "tech.curve.last": "El último punto debe llegar al 100%.",

  "tech.diagnostic.linuwu": "No se detectó el módulo linuwu_sense.",
  "tech.diagnostic.choices":
    "No se encontraron opciones de perfil de plataforma.",
  "tech.diagnostic.damx": "Se desconoce el estado del servicio DAMX.",
  "tech.diagnostic.legacyRgb":
    "No se encontró la utilidad o el dispositivo acer-rgb heredado.",
  "tech.diagnostic.legacyRgbService":
    "Se desconoce el estado del servicio RGB heredado.",
  "tech.diagnostic.fans":
    "No se encontraron canales de ventilador legibles.",
  "tech.diagnostic.cpuTemperature": "Temperatura de la CPU no disponible.",
  "tech.diagnostic.gpuTemperature": "Temperatura de la GPU no disponible.",
  "tech.diagnostic.rootStorage":
    "Capacidad del volumen del sistema no disponible.",
  "tech.diagnostic.calibrationAc":
    "La calibración figura en curso sin el cargador confirmado. Vuelve a conectarlo o detén la calibración explícitamente.",

  "tech.recovery.stop":
    "Detén las solicitudes de hardware en todas las aplicaciones. No repitas la solicitud fallida ni vuelvas a aplicar un preajuste.",
  "tech.recovery.record":
    "Anota el error, la función, el valor solicitado, los resultados del preajuste y la hora.",
  "tech.recovery.administrator":
    "Pide a un administrador que siga la revisión en docs/backend-control.md. Esta aplicación no puede quitar el bloqueo.",
  "tech.recovery.reopen":
    "Tras la revisión documentada, vuelve a abrir la aplicación, actualiza y haz cualquier cambio como una decisión nueva.",
  "tech.recovery.fanHeld":
    "El controlador indica ventiladores en CPU {cpu}% y GPU {gpu}%. El bloqueo también impide volver a Automático. El administrador debe usar el procedimiento de restauración preparado antes de la sesión y después resolver el bloqueo.",
  "tech.recovery.fanUnreadable":
    "No se puede leer el ajuste de los ventiladores. Considera que puede estar en manual hasta que un administrador confirme lo contrario.",
  "tech.recovery.fanRemains":
    "El ajuste {mode} de los ventiladores (CPU {cpu}%, GPU {gpu}%) está activo y sin supervisión. Elige Automático para devolver el control al firmware.",
  "tech.recovery.calibration":
    "La calibración de la batería figura en curso. Mantén el cargador conectado hasta que termine o detenla explícitamente.",
  "tech.recovery.calibrationHeld":
    "Detener la calibración también depende de que se resuelva el bloqueo.",
};
