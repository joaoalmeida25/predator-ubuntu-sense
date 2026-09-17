# Predator Ubuntu Sense — AI Core

## Arquitetura, API pública e preparação para extração

## Executive summary

O AI Core é uma visualização neural 3D reutilizável construída com React, TypeScript, Three.js, React Three Fiber e Drei. Ele representa sistemas, serviços, componentes, domínios, processos, fluxos, eventos, decisões, estados, métricas e execuções operacionais.

> Show your system thinking, processing and communicating in real time.

Atualmente, o AI Core reside dentro do Predator Ubuntu Sense. Sua arquitetura e sua API pública já estão estabilizadas para uma futura extração como biblioteca, mas o package independente ainda não existe.

## Estado atual

```text
Visual brain                          ✅
Semantic topology                     ✅
Inspection                            ✅
Operational runtime                   ✅
Success execution                     ✅
Degraded execution                    ✅
Failure + Recovery                    ✅
Directional transmission              ✅
Public contracts                      ✅
React facade                          ✅
Adapters                              ✅
Typed internal compatibility          ✅
Public examples                       ✅
Local API documentation               ✅
Physical package extraction           ⏳
```

## Arquitetura de alto nível

```text
Consumer
   ↓
Public API
   ↓
Validation / normalization
   ↓
Adapters
   ↓
Domain
   ↓
Topology / spatial representation
   ↓
Renderer
   ↓
Canvas / visualization
```

- **Consumer:** fornece dados, semântica, configuração, interação e runtime opcionais.
- **Public API:** define a superfície estável e independente do renderer.
- **Validation / normalization:** valida referências, aplica defaults e resolve IDs internos.
- **Adapters:** convertem contratos públicos para contratos internos tipados.
- **Domain:** concentra regras universais, sem depender das demos.
- **Topology / spatial representation:** deriva relações e organização visual.
- **Renderer:** orquestra inspection, apresentação e runtime para a cena.
- **Canvas / visualization:** executa a renderização 3D.

## Princípios arquiteturais

### Public API

A API pública deve permanecer pequena, explícita, fortemente tipada, independente do renderer e adequada ao uso em React. Ela não expõe Three.js, React Three Fiber, Drei, shaders, buffers, RAF, câmera, implementação da topologia, spatial map, runtime cursor ou visual state.

### React

O ponto principal de integração é:

```tsx
<NeuralCore model={model} />
```

A facade conecta os inputs públicos à validação, normalização, aos adapters e ao pipeline interno.

### Domain

O domínio é universal e não depende das demos.

```text
demos        ─┐
controllers  ─┼→ domain
visualization ─┘

domain → demos   proibido
```

## Public API

O entry point conceitual é `api/index.ts`. Ele congela a futura superfície equivalente a:

```ts
import {
  NeuralCore,
  type NeuralCoreModelInput,
  type NeuralCoreConfigInput,
  type NeuralCoreRuntimeInput,
  type NeuralCoreEvent,
} from "@future/neural-core";
```

O package ainda **não existe fisicamente**. O entry point atual prepara essa extração sem antecipar decisões de empacotamento.

## Model

### Entity

Representa um serviço, componente, processo, recurso ou outro elemento semântico do sistema.

### Cluster

Representa um domínio, agrupamento, território lógico ou contexto funcional.

```text
entity ≠ cluster
```

### Route

Uma route conecta endpoints discriminados, sem depender da estrutura espacial interna:

```text
entity → entity
entity → cluster
cluster → entity
cluster → cluster
```

### Pathway

Representa um fluxo ou caminho semântico relevante dentro do modelo.

### Metadata

```text
NeuralCoreMetadata
→ exclusivamente extensão fornecida pelo consumidor
```

Metadata não funciona como protocolo interno. Nenhuma chave reservada `__neuralCore*` permanece.

## IDs

Inputs públicos usam `string`. Após a normalização, o núcleo utiliza branded IDs como `NeuralCoreEntityId`, `NeuralCoreClusterId`, `NeuralCoreRouteId` e `NeuralCoreExecutionId`.

Consumidores React não criam branded IDs manualmente.

## Configuration

A configuração pública cobre:

```text
presentation
inspection
labels
visualization
accessibility
```

`accessibility.motion` aceita `system`, `reduced` ou `standard`. Detalhes do renderer não pertencem à configuração pública.

## Interaction

Os modos principais são `presentation` e `inspection`.

### Uncontrolled

O próprio Neural Core mantém o estado relevante. O consumidor pode fornecer `defaultInteractionState`.

### Controlled

O consumidor fornece `interactionState` e `onInteractionStateChange`. IDs usados pela camada React continuam sendo strings.

## Runtime

```text
sem runtime → representação estrutural / arquitetural
com runtime → execução operacional
```

O runtime público descreve execution, events, metrics, outcome e transições de estado. Ele não expõe RAF, cursor, frame, elapsed refs, buffers ou visual channels.

## Runtime operacional interno

Existe um runtime operacional genérico no domínio, independente das demos. Seus princípios de performance são:

```text
um único RAF
zero setState por frame
event-boundary snapshots
stable topology
incremental visual overlay
stable transmission IDs
```

## Cenários operacionais

Três execuções determinísticas validam o sistema:

```text
Success
Degraded
Failure + Recovery
```

Elas demonstram o fluxo conceitual:

```text
Client Request
→ API Gateway
→ Authentication
→ Core Service
→ Cache / Database
→ External AI/API
→ Response
```

## Visual transmission semantics

```text
linha             → mostra o caminho
cometa/protagonista → mostra onde a informação está
hub reaction      → mostra partida e chegada
```

Partículas ambientais e transmissões secundárias permanecem subordinadas ao protagonista operacional.

## Events

Os principais eventos públicos são:

```text
ready
cluster-selected
cluster-selection-cleared
interaction-mode-changed
execution-started
runtime-event-observed
execution-paused
execution-resumed
execution-completed
```

`runtime-event-observed` é o evento público emitido quando um evento da execução se torna ativo.

## Errors

Os erros públicos suportados são `input` e `runtime`. Não existe promessa pública de React Error Boundary para falhas de rendering.

## Internal bindings

O Dashboard preserva controllers já estabelecidos por meio de bindings internos estreitos:

```text
operational runtime binding
inspection binding
presentation binding
topology/model compatibility binding
```

```text
binding interno específico → permitido
bridge técnico genérico    → proibido
```

Bindings internos nunca fazem parte da API pública.

## Typed compatibility

O antigo metadata tunneling transportava dados equivalentes a:

```text
__neuralCorePositionHint
__neuralCoreStability
__neuralCorePlasticity
__neuralCorePathways
```

Esse protocolo foi eliminado. Informações necessárias à implementação agora trafegam por contratos internos tipados, enquanto a metadata pública permanece reservada ao consumidor.

## Inspection

Existe um único controller efetivo de inspection por fluxo.

```text
AiCorePreview
→ inspection controller
→ internal inspection binding
→ NeuralCoreRenderer
```

Reset View usa o mesmo estado e a mesma revision observados pelo Canvas. Não existe API pública imperativa para esse controle.

## Presentation

Choreography, narrative e scene direction não trafegam em metadata. A integração atual usa um binding interno tipado e específico para apresentação.

## Public vs internal boundary

| Public | Internal |
| --- | --- |
| `NeuralCore` | adapters |
| model | bindings |
| config | controllers |
| interaction | topology e spatial map |
| runtime | runtime engine |
| events | renderer e Canvas |
| errors | camera, shaders e buffers |
| validation e factories públicas necessárias | visual state e implementação das demos |

## Examples

Os exemplos em `api/examples/` atuam como consumidores externos e importam somente de `api/index.ts`.

### Minimal

`minimal.example.tsx` demonstra model, clusters, entities, uma route e `<NeuralCore model={model} />`.

### Inspection

`inspection.example.tsx` demonstra interação controlada, cluster selecionado e eventos.

### Operational

`operational.example.tsx` demonstra runtime, métricas, eventos, outcome e erros.

## Local documentation

`api/README.md` explica como integrar a API próximo ao código. Este documento registra a arquitetura e as decisões consolidadas do projeto.

```text
README                  → integração da API
documentação consolidada → memória arquitetural e decisões do projeto
```

## Do not reopen

- Entity e Cluster são conceitos distintos.
- Public IDs entram como strings.
- Branded IDs são internos ou resolvidos.
- Metadata não transporta dados internos.
- Runtime é opcional.
- Renderer e Canvas não fazem parte da API pública.
- O operational runtime não depende de demos.
- Não criar um segundo RAF.
- Internal bindings devem permanecer estreitos.
- Não recriar bridge genérico.
- Não transformar detalhes internos em props públicas preventivamente.
- Não criar API imperativa sem um caso de uso concreto.
- Não expor Three.js, React Three Fiber ou Drei na API pública.

## Estado de maturidade

A API está **architecturally stabilized**, mas ainda não está:

```text
physically extracted
versioned independently
published
validated as standalone package
```

## Próxima fase — extração física

Destino conceitual:

```text
packages/
└── neural-core/
```

Objetivos futuros: package isolado, entry point real, build próprio, peer dependencies, typings, package exports, example consumer, versionamento e publicação opcional.

Bundler final, nome definitivo, registry, release strategy e version number serão decididos somente na fase de extração.

## Checklist pré-extração

```text
[x] Visual estabilizado
[x] Runtime estabilizado
[x] Contratos públicos
[x] React facade
[x] Adapters
[x] Metadata limpa
[x] Typed internal compatibility
[x] Public entry point definido
[x] Public examples
[x] Local README
[x] Arquitetura documentada
[ ] Extração física
[ ] Build standalone
[ ] Consumer externo real
[ ] Versionamento/publicação
```

```text
Fase 5.1.4 — COMPLETE
AI Core API stabilization — COMPLETE
NEXT — Physical package extraction
```
