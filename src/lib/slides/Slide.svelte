<script>
  import CardSlide from './CardSlide.svelte';
  import SoloSlide from './SoloSlide.svelte';
  import Icon from './Icon.svelte';
  import QuestionBody from './QuestionBody.svelte';
  import AnswerBody from './AnswerBody.svelte';
  import TimerRing from '../present/TimerRing.svelte';
  import { questionSize } from './sizing.js';
  import { roundsWord, questionsWord } from '../format.js';

  let { slide, quiz, timer = null } = $props();

  const INK = '#1D3A2B';
  const GOLD_INK = '#B8901F';

  let round = $derived(slide.round);
  let question = $derived(slide.question);
  let topicLabel = $derived.by(() => {
    const topic = slide.topic || question?.topic;
    return `Kolo ${round?.number}${topic?.name ? ' · ' + topic.name : ''}`;
  });
  let topicNames = $derived(round ? round.topics.map((topic) => topic.name).filter(Boolean) : []);
  let questionCount = $derived(round ? round.questions.length : 0);
</script>

{#if slide.kind === 'intro'}
  <SoloSlide>
    <Icon name="mug" size={96} color={GOLD_INK} strokeWidth={1.5} />
    <h1 class="title">{quiz.title}</h1>
    {#if quiz.subtitle}<p class="sub">{quiz.subtitle}</p>{/if}
    <p class="gold-line">{quiz.rounds.length} {roundsWord(quiz.rounds.length)}</p>
  </SoloSlide>

{:else if slide.kind === 'rules'}
  <CardSlide tab="Než začneme" slideClass="rules">
    <h1>Pravidla</h1>
    <div class="rules-grid">
      {#each quiz.rules as rule}
        <p><span class="star">✦</span><span>{rule}</span></p>
      {/each}
    </div>
  </CardSlide>

{:else if slide.kind === 'round-intro'}
  <SoloSlide>
    <div class="icon-ring"><Icon name={round.topics[0]?.icon || 'mug'} size={96} color={INK} /></div>
    <p class="label">{round.number}. kolo</p>
    <h1 class="title medium">{round.title || topicNames.join(' · ') || `Kolo ${round.number}`}</h1>
    <p class="sub small">
      {#if round.author}Připravil {round.author} · {/if}{questionCount} {questionsWord(questionCount)}{#if round.guess} + tipovačka{/if}
    </p>
    {#if round.title && topicNames.length > 0}<p class="gold-line">{topicNames.join(' · ')}</p>{/if}
  </SoloSlide>

{:else if slide.kind === 'topic'}
  <SoloSlide>
    <div class="icon-ring"><Icon name={slide.topic.icon} size={96} color={INK} /></div>
    <p class="label">Nové téma · od otázky {slide.topic.questions[0]?.number}</p>
    <h1 class="title medium">{slide.topic.name}</h1>
  </SoloSlide>

{:else if slide.kind === 'question'}
  <CardSlide label={topicLabel} progress={{ current: question.number, total: questionCount }} tab="Otázka {question.number}" {timer}>
    <QuestionBody {question} />
  </CardSlide>

{:else if slide.kind === 'guess'}
  <CardSlide label={topicLabel} progress={{ current: questionCount, total: questionCount }} tab="Tipovačka" cardClass="guess" {timer}>
    <h1 class="q" style="font-size: {questionSize(question.text) + 8}px">{question.text}</h1>
    <p class="note gold">{question.note || 'Bod získá nejbližší odhad'}</p>
  </CardSlide>

{:else if slide.kind === 'handin'}
  <CardSlide label="Konec {round.number}. kola" tab="Odevzdání" {timer}>
    <div class="row">
      <div class="text">
        <h1 class="handin-title">Odevzdejte<br />archy</h1>
        <p class="sub left">Archy sbíráme, pak hned odpovědi</p>
      </div>
      <TimerRing {timer} big idleSeconds={quiz.handinTimer} />
    </div>
  </CardSlide>

{:else if slide.kind === 'answers-intro'}
  <SoloSlide>
    <div class="icon-ring"><Icon name="check" size={96} color={INK} strokeWidth={1.8} /></div>
    <p class="label">{round.number}. kolo</p>
    <h1 class="title medium">Odpovědi</h1>
    <p class="sub small">Archy máme, teď správné odpovědi</p>
  </SoloSlide>

{:else if slide.kind === 'answer'}
  <CardSlide label="Odpovědi · kolo {round.number}" progress={{ current: question.number, total: questionCount }} tab="Odpověď {question.number}" {timer}>
    <AnswerBody {question} />
  </CardSlide>

{:else if slide.kind === 'guess-answer'}
  <CardSlide label="Odpovědi · kolo {round.number}" progress={{ current: questionCount, total: questionCount }} tab="Tipovačka" cardClass="guess" {timer}>
    <p class="sub question-small">{question.text}</p>
    <span class="chip reveal">{question.answer}</span>
  </CardSlide>

{:else if slide.kind === 'round-end'}
  <SoloSlide>
    <Icon name={slide.isLast ? 'flag' : 'mug'} size={96} color={GOLD_INK} strokeWidth={1.5} />
    <h1 class="title medium">{slide.isLast ? 'Konec kvízu' : `Konec ${round.number}. kola`}</h1>
    <p class="sub">{slide.isLast ? 'Díky za hru!' : 'Další kolo za chvíli.'}</p>
  </SoloSlide>
{/if}
