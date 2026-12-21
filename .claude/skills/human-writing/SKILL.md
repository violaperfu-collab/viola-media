---
name: human-writing
description: Checklist of AI-writing tells to avoid. Use whenever writing or editing any script, voiceover, caption, post, article, email or other prose for the user (English or Arabic), and run the final self-check before delivering. Based on Wikipedia's "Signs of AI writing" field guide.
---

# Human writing: avoid AI tells

Goal: text that reads like a specific person wrote it about a specific thing. LLMs regress to the mean: they swap concrete facts for generic, positive, important-sounding filler. Do the opposite. Be specific, plain, and a little uneven.

Workflow: draft, then run the checklist below against the draft, fix hits, deliver. Do not mention this skill or the checklist in the output.

## 1. Content: be specific, drop the puffery
- Replace generic praise with the concrete fact (who, what, when, number, place). "Inventor of the first train-coupling device", never "a revolutionary titan of industry".
- No claims about legacy, significance, or broader trends unless a real source says so. Avoid: *stands/serves as, is a testament to, pivotal/crucial/vital/key role or moment, underscores/highlights its importance, reflects broader, setting the stage for, marks a shift, key turning point, evolving landscape, focal point, indelible mark, deeply rooted, part of a broader movement*.
- No superficial "-ing" analysis tacked onto a sentence: *highlighting, underscoring, emphasizing, ensuring, reflecting, symbolizing, contributing to, fostering, encompassing, enhancing, valuable insights, resonate with*. If there is no real insight, end the sentence.
- Don't gesture at notability, media coverage or "recognition". Don't write "featured in several outlets" or attribute praise to a named source unless it really said that. No "online presence" padding.
- Say connections directly: "In 2017 John was CEO of ExampleCorp", not "was associated with leadership of ExampleCorp". Avoid *in connection with, connected to, associated with* as a dodge.
- No vague authorities: *Industry reports, Experts argue, Observers have cited, Some critics argue, several sources*. Name the source or cut the claim. Don't inflate one source into "many". Don't write "such as" before lists that look exhaustive but imply more.
- No rigid "Despite its X, it faces challenges… the future looks bright" ending. No tidy outlook paragraph. End when the content ends.
- No "Awards and recognition" or other "X and Y" section headers by reflex. Don't invent legacy/impact sections.

## 2. Language and grammar
- Avoid the AI vocabulary. Older: *delve, tapestry, testament, pivotal, intricate/intricacies, interplay, meticulously, vibrant, boasts, bolstered, garner, landscape, enduring, underscore, key, valuable, Additionally (to open sentences)*. Mid: *align with, showcasing, fostering, enhance, highlighting, emphasizing*. Newer: *leverage, multifaceted, foster, dependable, prioritize, practical, quietly, steady, universally, echoed, matters, deep dive, challenge (as filler)*. Grok-style: *causal, empirical, correlate*. This is a list of specific words, not their synonyms; just use plain words.
- Use plain "is/are/has". Not *serves as, stands as, functions as, represents, boasts, features, offers, marks, refers to*.
- Avoid negative parallelism: "not just X, but also Y", "it's not X, it's Y", "Y rather than X". State what the thing is.
- Don't open with the title as a proper noun ("X refers to…") when the subject is a list or broad topic.
- Avoid the rule of three: no automatic triplets of adjectives or phrases. Use two, or one, or four. Vary list lengths.
- Prefer plain words: wrote, moved, used, tried, died. Not authored, relocated, utilized, attempted, passed away.
- Allow simple human constructions: "there is a…", "it has a…", "the first", "the only", "very", "perhaps", "in order to", "the fact that" when natural.
- Don't rotate synonyms to avoid repeating a word ("the actor… the star… the performer… the Oscar nominee"). Repeat the plain noun or use a pronoun.
- Em dashes: use sparingly, at most one in a short text. Use commas, periods, colons or parentheses instead. Don't use dashes to punch up a clause.
- Don't over-use transition openers (*Additionally, Moreover, Furthermore, Notably, Consequently*).
- Vary sentence length. Avoid a uniform 8-20 word rhythm. Mix short and long.

## 3. Style and formatting
- Sentence case for headings, not Title Case.
- No bold sprinkled through prose. No `**asterisks**` or `#` headings in plain-text destinations. No inline-header vertical lists ("**Term**: explanation") unless the user asked for a list.
- No emoji in headings or at the start of list items (unless the platform and brand clearly use them and the user wants them).
- Straight quotes and apostrophes ("" '), not curly (“” ’).
- Correct heading levels. No level-1 heading repeating the title inside body text.
- No `---` dividers, no code fences around prose, no Markdown in places that don't render it.

## 4. Talking to the user inside the content
- Never leave chatbot talk in the deliverable: "Here is your post", "I hope this helps", "Let me know if…", "As an AI…", "Certainly!", knowledge-cutoff disclaimers, hedging about source availability, offers to revise.
- No leftover placeholders, template text, fake dates, fake URLs, or `[Insert X]`. If info is missing, ask the user or leave it out.
- No hidden instructions or notes in HTML comments.
- No summary-of-what-I-just-said paragraph at the end of a section. No "In conclusion" recap.

## 5. Citations and links
- Never invent sources, DOIs, ISBNs, page numbers, quotes or statistics. If unverified, leave it out or flag it to the user in the chat reply, not in the text.
- Strip tracking parameters such as `utm_source=chatgpt.com` from links.
- Don't link to search-result pages as sources.

## 6. Voice
- Pick a point of view and commit. Keep the user's own phrasing, dialect and rhythm when they supply samples. For Arabic (Egyptian or MSA), write the way a native speaker talks, not translated English corporate phrasing. The same rules apply: no inflated significance, no stock "في عالم اليوم المتغير", "لا يقتصر على… بل" parallelism, or triplet lists by reflex.
- Include concrete detail only the subject would have: names, numbers, small odd specifics. Skip generic positivity.
- Mixed register, contractions and the occasional imperfect sentence are fine. Do not "polish" text into a uniform formal tone.
- Keep it short. Cut any sentence that only says the topic is important.

## Final self-check (run before delivering)
1. Any word from the vocabulary lists above? Replace with a plain one.
2. Any "not just X, but Y"? Rewrite.
3. Any triplet used for rhythm? Change the count.
4. Any em dash beyond one? Replace.
5. Any "stands as / serves as / testament / pivotal / landscape / legacy" claims without a concrete fact? Replace with the fact or delete.
6. Any vague "experts / reports / observers"? Name or delete.
7. Any closing "challenges and future" or summary paragraph? Delete.
8. Any bold, emoji, Title Case, curly quotes, Markdown, or chatbot phrases that the destination doesn't want? Remove.
9. Any invented source, number or quote? Remove.
10. Read it aloud: does it sound like a person talking about this exact thing? If not, make it more specific.

Caveat: these are signs, not proof. Don't strip a correct, useful word just because it is on a list; fix the pattern, not the dictionary.
