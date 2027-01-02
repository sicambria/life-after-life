// [INVENTED] One turning point in each life. Both ways are honest; neither is marked right. What is chosen is
// remembered on the last evening (`later`), by Lia (`lia`) and, where it must, in the life review (`review`).
// at: [scene, thing]. `closeAfter` ('act', 'leave', 'both' or absent) says when the scene's own closing line still
// holds. `loved` replaces the line of whoever comes in, `says` that of whoever was there when the choice was made.
// `left` is what each way leaves in the last room: one thing to see and touch, and where something stayed open, the way
// to mend it. It stands beside that room's own things, so check both against each other. Check every later line of a life against both ways.
// `mend` makes a way to put right what stayed open into something the entrant does there, or leaves be: [label, words, what is then written on it].
const mend = (label, text, after = '', more = {}) => ({ mend: { act: { label, text, ...more }, leave: { label: 'Leave it be' } }, ...(after && { after }) })
const T = (at, act, leave, more = {}) => ({ at, act: { label: act[0], text: act[1], later: act[2], lia: act[3] }, leave: { label: leave[0], text: leave[1], later: leave[2], lia: leave[3] }, ...more })
export const turns = {
  ana: T(
    [1, 'phone'],
    ['Dial the last digit', 'It rings four times. Then her voice, before you have said a word: “Is it you?” You talk until the rain stops. Neither of you mentions the house.', 'There is a second cup on the table. Your sister came on Sunday, talked all through the film, and stayed until this morning.', 'You rang your sister. She let it ring four times, and then she knew who it was.'],
    ['Let it rest', 'You lift your hand away. It has left a damp mark on the receiver. You dry it with your sleeve, all the way round.', 'You dusted the telephone this morning, as you do on Mondays. You took your time over it.', 'There is a number you still know by heart. You dusted round it every Monday.'],
    {
      closeAfter: 'leave',
      loved: { act: 'Tía rang me. She says you two talked all night, like girls. Now it’s my turn, I… Mamá?' },
      left: {
        act: { id: 'second', make: 'cup', at: [0.78, 0.8, 0.72], label: 'Your sister’s cup', text: 'She left it where she sat, a finger of cold tea in the bottom. You have not washed it. You dusted round it.' },
        leave: { id: 'note', make: 'paper', at: [0.82, 0.8, 0.72], label: 'A card to your sister', text: 'You wrote a new card: “The rain made me think of you.” You have signed it. You have not posted it yet.', ...mend('Add a line to it', 'Underneath you write: “Come and dry off.” You press hard enough to mark the table.', '“The rain made me think of you. Come and dry off.”') },
      },
    },
  ),
  peter: T(
    [0, 'phone'],
    ['Ring back now', '“He’s awake,” says the night nurse, and holds the receiver to his ear. You tell him about your day. He breathes. You stay on the line until he sleeps.', 'You still know the extension. Two one four. A night nurse, then a breath, then him.', 'You rang him, on a busy night. You stayed on the line.'],
    ['After the papers', 'You turn it face down. There are eleven pages still to read.', 'Twice this week you have woken in the dark and looked for the desk. There is no desk here.', 'A telephone lit up three times, one evening. We can look at that one day, or leave it be.'],
    {
      closeAfter: 'leave',
      left: {
        act: { id: 'note', make: 'paper', at: [0.8, 0.72, -1.78], label: 'A note from the night nurse', text: '“He slept well after you rang.” It came with his things. You have kept it in four wallets.' },
        leave: { id: 'fence', make: 'paper', at: [0.82, 0.72, -1.7], label: 'A few lines to your father', text: '“The telephone lit up at eight minutes to ten. I saw it.” It has taken you four sheets to get this far. You have not decided where one posts such a thing.', ...mend('Fold it under the watch', 'It makes the watch sit a little crooked. You leave it crooked.') },
      },
    },
  ),
  tomas: T(
    [1, 'sheet'],
    ['Hum it to her, softly', 'You hum the first eight bars from the doorway. Under the painted stars her breathing changes. She is not quite asleep any more, and does not say so.', 'Lena telephoned on Tuesday. “There was a tune,” she said. “When I was small. Did I dream it?”', 'You hummed it once, eight bars, in a dark doorway. She was not asleep.'],
    ['Fold it away', 'You fold the page along its old crease. She turns over in her sleep.', 'On one of these boxes lies a page folded so often that it opens by itself.', 'There is a page with her name on it. You folded it so often that the crease is nearly through.'],
    {
      closeAfter: 'leave',
      loved: { act: 'Papa? That was it. That was the tune, I knew I hadn’t dreamed it… Papa?' },
      says: { act: '(Under the painted stars, one foot is keeping time.)', leave: '(She is asleep. Her breathing is slow and even.)' },
      left: {
        act: { id: 'sheet', make: 'paper', at: [-2.09, 0.75, -1.79], label: 'Her tune, copied clean', text: 'You wrote it out again this week, all of it, with her name at the top. Lena can keep this one.' },
        leave: { id: 'sheet', make: 'paper', at: [-2.09, 0.75, -1.79], worn: true, label: 'The folded page', text: 'You found it, and opened it flat. This evening you will put it into her hand.', ...mend('Write the year on it', 'You do the sum, and write the year in the corner. It is further back than you thought.') },
      },
    },
  ),
  samuel: T(
    [1, 'bread'],
    ['Tell her about your own first loss', 'You tell her about Ellis, the first patient you lost, and how you mopped one corridor four times that night. She laughs, and then she cries, and then she eats.', 'A card came today from the young nurse. She has a ward of her own now. She signed it “Ellis’s friend”.', 'You gave her one of your own nights, on that bench.'],
    ['Say nothing, and stay', 'You break the bread and leave the silence alone. She eats all of her half, and then, without asking, some of yours.', 'Something was left on your step this morning, wrapped in a cloth. There was no name on it.', 'You broke the bread in two, and were quiet with her, on that bench.'],
    {
      says: { act: 'Four times? The same corridor? …Is there any more of that?', leave: '(She has stopped looking at the door.)' },
      left: {
        act: { id: 'note', make: 'paper', at: [0.05, 0.8, -0.1], label: 'A card from the ward', text: '“I tell the new ones about the corridor. It helps. Ellis’s friend.” You read it to the boy, and he asks who Ellis was.' },
        leave: { id: 'bread', make: 'bread', at: [0.0, 0.8, -0.05], label: 'Half a loaf, in a cloth', text: 'Wrapped the way you wrap it. Only one person has ever watched you do that.' },
      },
    },
  ),
  nina: T(
    [1, 'phone'],
    ['Answer that one', '“I’m coming Thursday,” you write. “Not for five minutes. For all of it.” Three dots appear at once. She was awake too.', 'On the bench the telephone holds her reply: “I’ll save you the chair by the window.”', 'She was keeping you the chair by the window. You had told her yourself that you were coming.'],
    ['Put it face down', 'You turn it over. The ceiling keeps a small square of light, and then lets it go.', 'You have not told her yet. You will, in a minute. You have the words this time.', 'You had her magazine under your arm. It had been on your list for four months.'],
    {
      left: {
        act: { id: 'flask', make: 'cup', at: [0.84, 0.55, -1.2], label: 'A flask of tea', text: 'Enough for two. You have ordered tea for four hundred without a second look. This morning you measured the sugar twice.' },
        leave: { id: 'magazine', make: 'book', at: [0.84, 0.55, -1.2], label: 'Her magazine', text: 'You have been meaning to bring it for four months. This morning it is coming with you.' },
      },
    },
  ),
  esther: T(
    [0, 'hand'],
    ['Stay until morning', 'You stay where you are. The charts can wait. Toward morning he opens one eye. “You’re still here,” he says. “So are you,” you say.', 'The white rose by the pots is his. You planted it for the morning you both saw come up.', 'You stayed with him until it was light.'],
    ['Stay until he sleeps', 'When his breathing settles you lay his hand on the blanket, and go to the next bed, and the next.', 'The white rose by the pots is his. You gave it the corner that stays dark until ten. He liked to sleep in.', 'You stayed until he slept, and then you stayed with others.'],
    {
      closeAfter: 'leave',
      says: { act: 'Is that light? …You’ll miss your breakfast, nurse.', leave: '(He is asleep. His hand lies open on the blanket.)' },
      left: {
        act: { id: 'fence', make: 'paper', at: [-0.77, 0.55, -1.72], label: 'A line from his daughter', text: '“He told me somebody stayed until it got light. Was it you?” You wrote back to say that it was.' },
        leave: { id: 'fence', make: 'paper', at: [-0.77, 0.55, -1.72], label: 'A line from his daughter', text: '“He said the nurse with the warm hands stayed until he slept.” You like to have it by you when you garden.' },
      },
    },
  ),
  david: T(
    [0, 'screen'],
    ['Write “I’m here”', 'You type it, check it for errors, check it again, and press Enter. The answer comes at once: “Oh. Hello.”', 'Marek, the colleague from that night, comes round on Fridays now. You play chess, badly, and hardly talk.', 'You wrote two words to someone in the dark.'],
    ['Mend the code instead', 'You mend one more thing that nobody had noticed was broken. When you look up, the chat has gone quiet.', 'Last week you answered Marek’s message, the one from years ago: “I saw this. I’m sorry. How are you?” He wrote back.', 'You answered him in the end. It took you some years, and four lines.'],
    {
      left: {
        act: { id: 'second', make: 'cup', at: [-0.35, 0.8, -1.35], label: 'His cup, from Friday', text: 'There is an inch left in it. He always leaves an inch. You wash it on Thursdays.' },
        leave: { id: 'fence', make: 'paper', at: [-0.35, 0.8, -1.35], label: 'His answer, copied out', text: '“I was up too. Thank you for writing back.” You do not copy many things out by hand.' },
      },
    },
  ),
  ibrahim: T(
    [1, 'letter'],
    ['Write “I was wrong”', 'You write the three words under his name, and stop. There is nothing to add. It has taken forty years and most of a page.', 'The letter that went on Monday has three words in it that the other ten did not.', 'You wrote three words, and then you put the cap back on the pen.'],
    ['Keep the eleventh draft', 'It says everything except that you were wrong. You know that. You fold it with care.', 'The letter went on Monday. One question is not in it. You are keeping that one for him.', 'There was a question you were keeping for him. It is still a good one.'],
    {
      closeAfter: 'both',
      loved: { leave: 'Baba? I was clearing the loft, and I found the kite. I brought it to… Baba.' },
      left: {
        act: { id: 'fence', make: 'paper', at: [0.95, 0.8, 1.4], label: 'The page beneath', text: '“I was wrong.” The pen went through to the next page. You have not thrown it away.' },
        leave: { id: 'note', make: 'paper', at: [0.95, 0.8, 1.4], label: 'A question, written small', text: '“What did you do with the kite?” It was not in the letter. Under it you have reminded yourself: “Then wait for his answer.”', ...mend('Send it after the letter', 'A second stamp, for seven words. The boy from downstairs runs with it to the box.', '', { gone: true }) },
      },
    },
  ),
  ben: T(
    [1, 'door'],
    ['Go in without a word', 'You go in, and sit, and lay your hand on the blanket, palm up. He looks at you for a long time. “There you are,” he says, and takes it.', 'Four thousand books, and the line you know by heart was never in one.', '“There you are,” he said, and took your hand. You had not said a word.'],
    ['Go in and say you are sorry', '“I’m sorry I was late,” you say. “For what?” he says. “We’re only talking.” And then you are.', 'You kept one thing from your father’s house: his slippers. They almost fit.', 'You said you were sorry. “For what?” he said.'],
    {
      says: { act: 'He’s easier, now you’re here. …I’ll put the kettle on.', leave: 'I could hear the two of you talking. …I’ll put the kettle on.' },
      left: {
        act: { id: 'note', make: 'paper', at: [0.05, 0.8, -1.2], label: 'Your own handwriting', text: '“There you are.” You wrote it down the same night, so as not to improve it.' },
        leave: { id: 'slippers', make: 'cloth', at: [-0.5, 0.02, 0.9], label: 'Your father’s slippers', text: 'You put them on in the evenings, to go as far as the kettle and back. They are a little short.' },
      },
    },
  ),
  julia: T(
    [0, 'glass'],
    ['Put it down, and ask her', '“Marguerite. What did they say?” The kitchen goes quiet. A candle spits. She tells you, and you take her hand.', 'There is somebody on the stairs again. They come up one at a time, shut the door, and tell you how they really are.', 'Twelve people at your table, and one could hear the candles.'],
    ['Raise it, and tell the one about the ferry', 'You lift it. You are magnificent. The kitchen laughs until it aches, and she laughs too, with her eyes on the tablecloth.', 'You never did ask her at the table. You asked in the car, afterwards, and she told you everything.', 'You asked her in the car, with the engine off. It was a cold night, and neither of you put the heating on.'],
    {
      says: { act: 'Thank you for asking me, Jules. I’d have carried it home with me.', leave: 'It’s a good one, the ferry. …No, it’s nothing. It’ll keep.' },
      left: {
        act: { id: 'glass', make: 'cup', at: [1.12, 0.72, -1.76], label: 'A glass from downstairs', text: 'Marguerite brought it up with an inch in it. “You are still at the table,” she said, and did not make a joke of it.' },
        leave: { id: 'note', make: 'paper', at: [1.1, 0.72, -1.74], label: 'A question for Marguerite', text: '“Tell me how you are. The long version.” In the margin there is a ferry, crossed out.' },
      },
    },
  ),
  olga: T(
    [1, 'pot'],
    ['Let the girl choose what to plant', 'She chooses with her eyes shut. “This one.” Neither of you can read the packet. You plant it anyway, and name it Tuesday.', 'The pot on the balcony has a name on it: Tuesday. Since this morning it has had a green thread in it as well. Nobody can say of what.', 'You let a child choose with her eyes shut. The packet is still on your windowsill, and nobody can read it.'],
    ['Plant sweet peas, for Vera', 'Sweet peas, then. You show her how to nick each seed. “Who’s Vera?” she asks, and you tell her, all the way to supper.', 'Two of the sweet peas are up, like small green hooks. The girl has told them whose they are.', 'You said your sister’s name aloud, all the way to supper.'],
    {
      closeAfter: 'both',
      says: { act: 'Tuesday! …Does Tuesday like a lot of water, or a bit?', leave: 'Is Vera bigger than you? …Then she can have the first one.' },
      left: {
        act: { id: 'note', make: 'paper', at: [-1.1, 0.72, -1.48], label: 'A spare label', text: '“Tuesday.” The girl made two, in case the wind took the first.' },
        leave: { id: 'note', make: 'paper', at: [-1.1, 0.72, -1.48], label: 'A label for the pot', text: '“Vera’s.” The girl wrote it, and asked when Vera is coming to see them.' },
      },
    },
  ),
  rosa: T(
    [1, 'letters'],
    ['Ask him to come', 'You write it plainly, between the beans and the weather: “I would like to see you.” Your hand shakes only a little. You draw the door standing wide.', 'There is an answer from your son by the bed. It has been read so often that it will not lie flat.', 'You asked him, between the beans and the weather.'],
    ['Send only good news', 'Weather. Beans. A joke about a snail. At the bottom, the very small door, open.', 'The letter went on Monday: weather, beans, the snail. Your daughter posted it, and was a long time coming back.', 'Beans, weather, a snail. You drew him the door every time.'],
    {
      closeAfter: 'leave',
      left: {
        act: { id: 'fence', make: 'paper', at: [0.9, 0.72, -1.81], label: 'His answer', text: '“I’m coming. Keep the door as it is.” He has underlined “coming”. He never underlines.' },
        leave: { id: 'fence', make: 'paper', at: [0.9, 0.72, -1.81], label: 'A page you added', text: '“I would like to see you.” You wrote it last night. You have not posted it.', ...mend('Give it to your daughter to keep', 'She reads it twice, and puts it in the inside pocket, the one with the zip.', '', { gone: true }) },
      },
    },
  ),
}

// [INVENTED] A smaller choice, in the first place of each life. Neither way is marked right. What came of it is met in a
// later place: a thing that stands there only after that way (`thing`), or someone there who says something else (`line`).
// Where it left something open, there is a way to mend it (`mend`). `to` moves the thing, `gone` takes it along.
// Left undecided, nothing comes of it, so every line around it must hold three ways.
const S = (id, act, leave) => ({ at: [0, id], act, leave })
const W = (label, text, then, more = {}) => ({ label, text, then, ...more })
export const seconds = {
  ana: S('cup',
    W('Give him your cup', 'You put it down in front of him, with the chip to the wall. “It’s still hot,” he says, as if that were the news.',
      { in: 2, thing: { id: 'towel', make: 'cloth', at: [-0.72, 0.95, -2.45], label: 'The towel, folded his way', text: 'In three. You fold it in four. He dried your cup on Sunday and put everything back nearly right.' } }, { to: [1.05, 0.8, 0.85] }),
    W('Drink it while it is hot', 'Three swallows, standing up. He watches you as if you had taken off your coat.',
      { in: 2, thing: { id: 'note', make: 'paper', at: [0.02, 0.8, 0.72], label: 'A note from Mateo', text: '“Can I come tonight? I keep not saying it: sit down, Mamá. Let me cook for you, for once.” It was tucked against the fruit bowl.', ...mend('Write an answer on it', 'You write: “Come hungry. I will sit down for it.” You go over “sit” twice.', '“Come hungry. I will sit down for it.”') } }),
  ),
  peter: S('plaque',
    W('Ask Dana what the wing is like', '“It has a garden,” she says. “Nobody can find the door.” She draws you a map. She has her coat on.',
      { in: 2, thing: { id: 'note', make: 'paper', at: [-0.15, 0.9025, -2.42], label: 'Dana’s map', text: '“Left, left, then push hard.” Dana drew it years ago. On Tuesday you went at last, to the garden you had paid for. The door does stick.' } }),
    W('Straighten it', 'It was straight.',
      { in: 2, thing: { id: 'peas', make: 'vase', at: [-0.15, 0.9025, -2.42], label: 'Flowers from the garden', text: 'A nurse brought them up. “Which garden?” you said. It turns out you paid for it.', ...mend('Ring, and ask the way down', '“Left, left, then push hard,” says the nurse. You write it on the back of your hand.') } }),
  ),
  tomas: S('list',
    W('Leave it at nineteen', 'Nineteen songs, the same as always. You know to the minute when they will start to dance in a line.',
      { in: 2, thing: { id: 'note', make: 'paper', at: [0.12, 0.9025, -2.42], label: 'A card from Ilse', text: '“Tuesday. Bring one of yours, or I bring one of mine.” She cannot write a tune. She has told you so in four languages.', ...mend('Answer her on the back', 'You write: “Number twenty, then.” You leave out the full stop, and put it back.', '“Number twenty, then.”') } }),
    W('Write “20. Mine” at the bottom', 'Small letters. Ilse reads them upside down and says nothing, very loudly.',
      { in: 2, thing: { id: 'fence', make: 'paper', at: [0.12, 0.9025, -2.42], label: 'A letter from a bride', text: '“What was the last one you played? He still whistles it in the car.” You had given it no name.' } }),
  ),
  samuel: S('tag2',
    W('Tell him the score', 'Two nil, you say, and who scored. After a long time one finger taps the rail. Twice.',
      { in: 1, thing: { id: 'note', make: 'paper', at: [-0.62, 0.55, -1], label: 'A scrap from the ward', text: '“Mr Lindqvist spoke. He said: offside.” The night nurse has underlined it.' } }),
    W('Let him sleep', 'You draw the door to, until the light on his floor is only a line.',
      { in: 1, thing: { id: 'note', make: 'paper', at: [-0.62, 0.55, -1], label: 'A scrap from the ward', text: '“Mr Lindqvist slept until nine. Then he asked for the man with the scores.”', ...mend('Write the score on it', 'You write: “Two nil. Both after half time.” You draw the second goal.', '“Two nil. Both after half time.”') } }),
  ),
  nina: S('card',
    W('Stand it by the screen', 'Monday will see it. Monday sees everything.',
      { in: 2, thing: { id: 'note', make: 'paper', at: [-0.84, 0.55, -1.2], label: 'A yellow note', text: '“You left the card on your desk. It looked like it mattered.” It was in your coat, with the card. No name.', ...mend('Write on the back of it', 'You write: “It did. Thank you.” You will find out whose hand it is. You know everyone’s birthday, and nobody’s writing.', '“It did. Thank you.”') } }, { to: [-1.42, 0.8, -1.5] }),
    W('Put it in your coat pocket', 'In with the drink tokens, where you will really find it.',
      { in: 1, thing: { id: 'card', make: 'paper', at: [-0.05, 0.55, 0.06], label: 'The card, from your pocket', text: 'Two drink tokens, a lip balm, and Thursday at nine. You lay it on top.' } }, { gone: true }),
  ),
  esther: S('peas',
    W('Keep them on the desk', 'Whoever comes in at seven will think the hospital sent them. The night has them until then.',
      { in: 1, thing: { id: 'note', make: 'paper', at: [-0.9, 0.95, -1.92], label: 'A note from the day shift', text: '“Who brings the flowers? We would like to thank them.” It has been beside the kettle all week, where nobody can miss it.', ...mend('Answer it', 'You write: “Nights. Help yourselves, back gate, mind the cat.”', '“Nights. Help yourselves, back gate, mind the cat.”') } }),
    W('Carry them to his bedside', 'You do not let the glass touch the wood. He turns his head toward sweet peas, in the dark.',
      { in: 2, thing: { id: 'peas', make: 'vase', at: [-1.45, 0.55, -1.48], label: 'Sweet peas, in a glass', text: 'His daughter sent you the seeds, because he had told her about your sweet peas. These are the first.' } }, { to: [-1.1, 0.72, -2.35] }),
  ),
  david: S('fix',
    W('Put your name on it', 'Author. You type it, delete it, and type it again. It fits the box.',
      { in: 1, line: ['Priya', 'I saw the repair. Your name’s on it. Half past two in the morning, David. …I wondered who sits up at that hour to repair a thing nobody has asked about.'] }),
    W('Leave that line blank', 'Author. The cursor blinks eleven times, and you save it as it is.',
      { in: 2, thing: { id: 'note', make: 'paper', at: [-1.35, 0.9025, -2.17], label: 'A card from Priya', text: '“Found your eleven lines. Nobody else spaces things like that.” You had thought it was untraceable.', ...mend('Sign it', 'You write: “Yes. Mine. Sorry about the spacing.” Then you even up the full stops.', '“Yes. Mine. Sorry about the spacing.”') } }),
  ),
  ibrahim: S('envelope',
    W('Hand it back in open court', '“Counsel has mislaid something,” you say. Nobody laughs. The clerk writes it down.',
      { in: 2, thing: { id: 'note', make: 'paper', at: [1.45, 0.8, 1.42], label: 'A card from counsel', text: '“You were right. You might have told me quietly. My daughter was in the gallery.” It came the week after.', ...mend('Write to him', 'You write: “I might have. How is she?” You do not call it a finding.', '“I might have. How is she?”') } }, { gone: true }),
    W('Send it back without a word', 'You lay it where he cannot miss it, and study the ceiling until it has gone.',
      { in: 2, thing: { id: 'note', make: 'paper', at: [1.45, 0.8, 1.42], label: 'A card from counsel', text: '“You never said a word. I still look up whenever you come in.” He has left off his name again.' } }, { gone: true }),
  ),
  ben: S('book',
    W('Put it aside, to lend', 'It is your fourth copy. The first three are still out.',
      { in: 2, thing: { id: 'note', make: 'paper', at: [-0.1, 0.8, -1.4], label: 'A card, instead of a book', text: '“I read one page and rang my mother. Can I keep it?” A friend wrote this, about the book you lent.' } }),
    W('Underline it once more', 'You underline it in green, the one pencil you had not used yet.',
      { in: 2, thing: { id: 'copy', make: 'book', at: [-2.25, 0.752, 1.6], label: 'Your father’s copy', text: 'You found it in his shed, under the fence staples: a book you once told him about. He never said that he had read it. A bus ticket marks his place, on page nine.', ...mend('Read page nine', 'You read it standing up. There is a river in it. He was right to stop there for a while.') } }),
  ),
  julia: S('list',
    W('Leave everyone where they are', 'It is a good table. It would hold in a storm.',
      { in: 2, thing: { id: 'note', make: 'paper', at: [-0.15, 0.9025, -2.42], label: 'A place card', text: '“Next time, put me by you.” Marguerite’s writing, on the back of her own name. It was in with the cards.', ...mend('Write on it', 'You write: “Here, by me. No speeches.” You cross out “No speeches”, and then put it back.', '“Here, by me. No speeches.”') } }),
    W('Move Marguerite beside you', 'You swap two cards while nobody is looking. Marguerite is looking.',
      { in: 1, line: ['Marguerite', 'You moved my card, that evening. I do notice things. …Don’t be funny, Jules. Not this morning. I’ll just hold your bag.'] }),
  ),
  olga: S('knit',
    W('Put the needles down', 'You lay them side by side. They look relieved.',
      { in: 2, thing: { id: 'note', make: 'paper', at: [0.38, 0.9025, -2.42], label: 'A card from a boy of fourteen', text: '“Is the scarf still for me? Nobody at school has a real one.” He has signed it with his whole name, in case.', ...mend('Write back', 'You write: “Yes. One week. Eat something.”', '“Yes. One week. Eat something.”') } }),
    W('Knit another row', 'And another. He has grown again since New Year. One must keep ahead of them.',
      { in: 2, thing: { id: 'knit', make: 'cloth', at: [0.36, 0.9025, -2.475], label: 'The scarf, worn once', text: 'He came on Sunday and wore it the whole visit, indoors, in June. He left it so that you would do the other end.' } }),
  ),
  rosa: S('songbook',
    W('Teach him the new one', 'Seven parts, and a sneeze in the middle. He gets the sneeze at once, and runs it over to the others.',
      { in: 1, thing: { id: 'note', make: 'paper', at: [-0.05, 0.8, -1.5], label: 'A page in crayon', text: '“We did the sneeze 40 times.” It was under your door this morning, with a petal.', ...mend('Put it in with his letter', 'You fold it in with the weather. He can work out for himself what the sneeze is for.', '', { gone: true }) } }),
    W('Let him choose', 'He chooses the one about the goat. All nine verses. The others join in from the tap.',
      { in: 1, thing: { id: 'note', make: 'paper', at: [-0.05, 0.8, -1.5], label: 'A page in crayon', text: '“Goat, verse 10. We made it up.” It was under your door this morning. It does not rhyme.', ...mend('Put it in with his letter', 'You fold it in with the weather. Your son will know verse four. He made it up.', '', { gone: true }) } }),
  ),
}

// [INVENTED] What the hands left be is answered later, in the words of a thing that stands there anyway: [place, thing, words].
// Nobody scolds, and what is written on the thing itself does not change.
export const undone = {
  ana: [2, 'apron', 'You never went back to the plates that night. In the morning they were in the rack, and there was soap on the cupboard door. You fold the apron.'],
  peter: [2, 'watch', 'You carried it home in its clear bag. It was a year before you wound it. It still runs four minutes fast.'],
  tomas: [2, 'guitar', 'You left it out, that Tuesday. Ilse let the strings down for you and brought it round. You tune the third one. It takes four seconds.'],
  samuel: [2, 'cap', 'Thirty-one years. One morning the floor was half done when you were called away. When you came back it was finished. Nobody has ever owned up.'],
  nina: [1, 'photo', 'You at seven on your mother’s shoulders at a fairground. She says there was a telephone ringing in a booth behind you both, on and on, and nobody minded.'],
  esther: [2, 'trowel', 'You worked the double shift, and the seedlings waited. You press the last of them in. The soil is warm from the day.'],
  david: [2, 'mug', 'You told Priya in the end, in the car park, in the rain. “It was mine.” Then she asked about the mug. Four minutes ten. She laughed at three.'],
  ibrahim: [1, 'book', 'The young man from court three. A colleague gave him the year, and wrote to the school. He finished it from in here. It was you he asked to come and see it.'],
  ben: [1, 'slippers', 'Side by side on the bench, toes to the door. Your brother says they were in the message. You say you know, you played it in the end. He says he had wondered.'],
  julia: [2, 'calendar', 'Every date filled in your round hand. Under one Tuesday, very small: “Opened it. At home. M. made toast.”'],
  olga: [1, 'tin', 'The packets are years out of date. You shake one by your ear, but the television is still talking indoors. You go in, turn it off, and try again. Something rattles.'],
  rosa: [2, 'beans', 'The seed tin was still shut when you went in that Saturday. He brought it up himself, open, with these. The note in crayon says: “I only dropped some.”'],
}

// [INVENTED] The review of that moment when the hands left it be: [which of the three, words]. Gated with the review itself.
export const passedBy = {
  esther: [1, 'Your name is still there, with its question mark. She looks at your shoes. She pencils her own name in beside it.'],
  david: [0, 'All week she waited for somebody to say it. It came in the car park, in the rain, with one of your shoelaces undone.'],
  ibrahim: [0, 'In the end another judge asked him. He had been watching you turn over the pages. You went back to one of them twice.'],
}

// [INVENTED] On looking back at one's own resting body, a line for each life. Peaceful, whole and plain; nothing of how.
// A player's own character may be resting there, so no line says how the face or the clothes look.
export const beheld = {
  ana: 'Behind you, if you turn, somebody has sat down properly: both arms on the armrests, and nothing in the hands to wash or carry. You know the face from the dark window over the sink. It is yours. Nobody has ever seen it with so little to do.',
  peter: 'Should you turn round, the bed is taken. It is you lying there, keeping no appointment. You have signed a great many pictures of that face. In none of them were the eyes closed.',
  tomas: 'There is someone in the chair behind you, if you care to look, with the head a little to one side, listening for a flat string. That is you. You had sometimes wondered what the dancers saw.',
  samuel: 'Someone is in the big chair, very still, both feet flat on the floor. You need not look, but it is you. All those years you went quietly past people resting. You go quietly now.',
  nina: 'Look round, if you want to. Under the shelter somebody is sitting as people sit once the guests have gone. It is you. There is room on both sides.',
  esther: 'When you look back you look at the hands first, as you would with anyone. They are open, and there is soil on them. Then the face. It is your own, and it is not listening for a bell.',
  david: 'Behind you, the chair, and you in it. It is the face from the small square in the corner of every call. It is not checking how it looks.',
  ibrahim: 'You may turn round. In the chair by the window is someone you have met chiefly in the mirror of a robing room. It is you, with both hands open and no finding to give. You had thought the face was sterner.',
  ben: 'Look back, if you like. There is somebody in the armchair, hands in the lap, no pencil in either. It takes you a moment to place the face. You keep wanting to look it up.',
  julia: 'Do look, if you care to. There against the pillows is somebody who is not performing. It is you. So that is what you do when there is nobody watching.',
  olga: 'If you turn your head, there is somebody in the chair by the telephone, very upright, as for a photograph. Yes, you. Nobody ever told you that you sit like Vera.',
  rosa: 'Behind you someone has been tucked in, with the corners done your way. You are the one lying there, as peaceful as the end of a song. Your daughter is still in her chair.',
}

// [INVENTED] The far light, a line for each life. Never more than can be seen: one low warm light, a person beside it too
// far away to see clearly, who does not call and waits to be asked.
export const far = {
  ana: 'Past the last roof somebody has left a light on, low and warm, as one does for whoever is out late. A person is standing by it, too far off to make out. They have not called you to the table. They are waiting to be asked.',
  peter: 'There is one light on, beyond the roofs, too low for an office. It is warm, and somebody is next to it, too far away to recognise. You have not been sent for. They will wait there until you ask.',
  tomas: 'A long way off one light holds, low and warm, like a note somebody has the breath for. A figure is beside it, without a face from here. They give you no cue. The first word is yours, if you want it.',
  samuel: 'Right at the far end there is a lamp, low and warm, the one a corridor keeps on all night. Somebody is standing by it. At this distance you cannot put a name to them. They have not called out. They will stay there until they are asked.',
  nina: 'One light is still on, right at the back of everything, low and warm, like the last table at a party. Somebody is there, too far away to wave to. They are not shouting your name. You could go over and ask them theirs.',
  esther: 'Past the last garden there is a light, warm, and turned down low, as one turns it down for a sleeper. Someone is up beside it. You cannot tell who from here. There is no bell. If you want them, you have only to ask.',
  david: 'One light. Low, warm, a long way off. One person next to it, too small to have a face. They have sent nothing. They will wait until you ask.',
  ibrahim: 'Let it be noted that there is a light: a long way off, low and warm, with one person beside it. You could not swear to who. No summons has gone out. That person will hear any question you care to put, and will accept a no.',
  ben: 'There is a light, far off, low and warm. You own several accounts of it, and they disagree. Someone is standing there, too distant to describe. They do not beckon. They are waiting for a question.',
  julia: 'Now that is a light. Low, warm, miles away, and rather flattering. Somebody is standing in it, too distant to place, which is maddening. They are not calling you on. You would have to go over and ask.',
  olga: 'One of the stars is much too low. That is a lamp, then, and a warm one. Someone is standing by it, and at this distance, who can say. They do not ring and they do not shout. They wait to be asked, like a person who was well brought up.',
  rosa: 'Far down past the gardens something is lit, low and warm, like a door left open a hand’s width. Somebody is there, too far off to see whose child. Nobody is calling you in. They will wait there, in case you ask.',
}

// [INVENTED] One thing in each life that the entrant's own hands do, step by step, where it stands. Every step is a press,
// never a hold and never timed; walking off leaves it be, without comment. The last step is answered by the scene's own `close`.
// at: [scene, thing]. steps: [verb, motion, sound, line]. `hold`: a page or a screen is brought near to be read, everything
// else stays where it is used. `after`: the text the thing carries once it is done, where that changes what is written on it.
// `worn`: it goes with the person from here on. `reply`: whoever is there answers the first step, and until then says only `before`. `done`: what the thing is called once there is nothing left to do.
const D = (at, steps, more = {}) => ({ at, steps, ...more })
export const deeds = {
  ana: D([0, 'plates'], [
    ['Wash a plate', 'scrub', 'water', 'One plate, both sides, and into the rack. Behind you he has not gone up yet.'],
    ['Wash the next one', 'scrub', 'water'],
  ], { done: 'The plates' }),
  peter: D([1, 'watch'], [
    ['Wind the watch', 'wind', 'ratchet', 'A few turns, until it pushes back. He did this every morning, before he spoke to anyone.'],
    ['Put it on', 'lift', 'strap'],
  ], { hold: true, worn: true }),
  tomas: D([0, 'guitar'], [
    ['Play the flat string', 'pluck', 'melody', 'It is a little flat, and under it is the start of something. Five notes. Ilse looks up. You let it stop.'],
    ['Loosen the strings', 'stow', 'slacken'],
  ]),
  samuel: D([0, 'mop'], [
    ['Mop from wall to wall', 'sweep', 'water', 'Wall to wall, and back. The ceiling lights come up one by one in the wet floor.'],
    ['Do one more length', 'sweep', 'water'],
  ]),
  nina: D([0, 'phone'], [
    ['Send her a heart', 'dip', 'tap', 'A small red heart. Delivered. You will reply properly later.'],
    ['Look up', 'still', 'cloth'],
  ], { hold: true, after: 'Two missed calls from “Mum”. One message, from your mother: “The clinic is Thursday at 9. Will you sit with me, if you can?” Beside it, the small heart you sent.' }),
  esther: D([1, 'rota'], [
    ['Rub it out', 'rub', 'brush', 'It takes more rubbing than you expected. The paper goes soft. Nobody stops you.'],
    ['Write “No”', 'rub', 'pen'],
  ], { hold: true, after: 'Beside your name, in your own hand: “No.”' }),
  david: D([1, 'report'], [
    ['Take a breath', 'lay', 'breath', 'The air conditioning goes on. You lay the report where the whole table can see it.'],
    ['Say it', 'still', 'cloth'],
  ], { hold: true }),
  ibrahim: D([0, 'file'], [
    ['Ask him a question', 'still', 'cloth', '“What were you good at, before you stopped going to school?” He looks behind him, to see whom you mean.'],
    ['Decide, and sign', 'rub', 'pen'],
  ], { reply: true }),
  ben: D([0, 'voicemail'], [
    ['Hold it to your ear', 'lift', 'cloth', 'You hold it to your ear, and do not press play. One minute forty-seven. From in there you can hear the study.'],
    ['Turn it face down', 'flip', 'tap'],
  ], { hold: true }),
  julia: D([1, 'letter'], [
    ['Turn it over', 'flip', 'paper', 'Somebody wrote your name with care, and sealed this, and went to lunch.'],
    ['Open it', 'lift', 'tear'],
  ], { hold: true }),
  olga: D([0, 'remote'], [
    ['Point it at the television', 'lift', 'tap', 'You point it at the doctor, and press. One bar, then another. Under the voices there is a clock.'],
    ['Turn it all the way down', 'dip', 'tap'],
  ], { quiet: 'voices' }),
  rosa: D([0, 'tin'], [
    ['Try the lid', 'rub', 'brush', 'You press with one thumb, and then with both. Behind you a small person has stopped singing.'],
    ['Hold it out to him', 'lift', 'tap'],
  ], { hold: true }),
}

// [INVENTED] The same things (`left`), as they are met on the welcome table: true once the life is over, promising nothing.
export const kept = {
  ana: { act: 'The cup she drank from, with a finger of tea still in it. She stayed until morning.', leave: '“The rain made me think of you.” You wrote that, and put your name to it.' },
  peter: { act: '“He slept well after you rang.” You carried it through four wallets.', leave: '“The telephone lit up at eight minutes to ten. I saw it.” This is the sheet you kept. The three before it said more.' },
  tomas: { act: 'All of it, in your best hand, with her name at the top.', leave: 'Sixteen bars, opened flat. You wrote them for her when she was two.' },
  samuel: { act: '“I tell the new ones about the corridor. It helps.” Underneath, she has drawn a mop.', leave: 'Half a loaf, wrapped the way you wrapped it. Somebody had been watching how.' },
  nina: { act: 'Enough for two, and still warm. There are two cups.', leave: 'You had meant to bring it for four months. On the last morning you had it with you.' },
  esther: { act: '“He told me somebody stayed until it got light.” Somebody did.', leave: '“The nurse with the warm hands stayed until he slept.” He told his daughter so.' },
  david: { act: 'His cup, with an inch left in it. He always left an inch.', leave: '“I was up too. Thank you for writing back.” You copied it out by hand.' },
  ibrahim: { act: '“I was wrong.” You pressed so hard that it is on this page too.', leave: '“What did you do with the kite?” Seven words, small and quite clear.' },
  ben: { act: '“There you are.” His words, in your hand, left just as he said them.', leave: 'A little short for you. You wore them anyway, in the evenings.' },
  julia: { act: '“You are still at the table,” she said, when she brought it up to you.', leave: '“Tell me how you are. The long version.” You had left her most of the page.' },
  olga: { act: '“Tuesday.” The girl made two, in case the wind took the first.', leave: '“Vera’s.” The girl’s writing, and your sister’s name.' },
  rosa: { act: '“I’m coming. Keep the door as it is.” The fold has gone soft with reading.', leave: '“I would like to see you.” It is said plainly, in your own hand.' },
}

// [INVENTED] In the garden, Jo answers how this life holds a branch. It rests on the whole life, never on one choice in it.
export const hands = {
  ana: '“Those have been in warm water most of their lives,” says Jo, with a look at your hands. “This is only more of the same. Colder.”',
  peter: '“You hold it as if it could be late,” says Jo. “It can’t. It is a tree.”',
  tomas: '“You are keeping time on the bark,” says Jo. “Don’t stop. The tree doesn’t mind.”',
  samuel: '“You stand like someone who has done nights,” says Jo, and moves over to make room.',
  nina: '“Two hands,” says Jo. “Nothing in either of them. That is all it needs.”',
  esther: '“You have steadied heavier than this,” says Jo. “And you may let go whenever you like. I mean that.”',
  david: '“You needn’t know how,” says Jo. “I didn’t. Ask me anything twice.”',
  ibrahim: '“Nobody has to decide anything about this one,” says Jo. “We only hold it, and see which way it leans.”',
  ben: '“Everyone holds their breath the first time,” says Jo. “It holds better if you don’t.”',
  julia: '“People go quiet when they do this,” says Jo. “I have never minded.”',
  olga: '“Listen,” says Jo. “You can hear it when the cord is right.”',
  rosa: '“I do the kneeling,” says Jo. “You say when. You have done this before.”',
}

// [INVENTED] Said to this life alone: the first line on rising from the seat, the others outside, as many as this life has words for.
// The last always says that staying is allowed. No promise, no cause, nothing asked.
export const leaving = {
  ana: [
    'You are a hand’s width above the floor, and your back has stopped complaining. Nothing is on the stove.',
    'The wall lets you through as it does the smell of onions. Out there it is evening. Somebody is washing up, and somebody else, without being asked, has picked up a towel.',
    'Nobody out here is waiting to be fed. Stay by any window you like, for as long as you like.',
  ],
  peter: [
    'You are a little above the bed. Nothing hurts. You wait for somebody to bring you the form to sign for that.',
    'Glass, brick, hedge. You built a good deal of that sort of thing, and none of it stops you.',
    'It is evening in the street, whatever the watch makes it. Through one window you see two people who have let their supper go cold. They have not finished talking.',
    'No one is expecting you by a certain time. You may stay near them for as long as you wish.',
  ],
  tomas: [
    'You have come up off the chair as lightly as a grace note. Your fingertips, hard for thirty years, are soft.',
    'Music has always gone through these walls. The neighbours have mentioned it. Now you go the same way.',
    'It is evening in the street. From one window comes a tune, played badly, stopped, and begun again from the top.',
    'You may stay for as many repeats as you like.',
  ],
  samuel: [
    'You are up off the chair, and your knees did not have to be asked. From here you can see the whole floor. You missed nothing.',
    'No keys, no trolley. The wall lets you by, and so does the next. In one window along the evening street a man is mopping a floor, slowly, singing.',
    'There is no round to finish. Stop wherever you like, and stay till you have had enough.',
  ],
  nina: [
    'You are standing on nothing much, just above the bench. Nothing hurts. You are not even cold.',
    'The glass of the shelter lets you through like breath. It seems to be evening out there, whatever the timetable says. Two people are sitting over a plate of chips. Their telephones are in the other room, and neither has noticed.',
    'Stay near them, if you would like to. For once you can be the last to leave.',
  ],
  esther: [
    'You are up off the bench, and nobody rang. Your feet do not ache. There is no one to lift and no one to turn.',
    'You go through the hedge and not one leaf moves. You always could.',
    'Lamps are on along the street. In one room someone is sitting up beside a bed, with one shoe off. You know what time it feels like in there.',
    'Nobody needs you to stay. You may, for as long as you please.',
  ],
  david: [
    'You are above the desk. Nothing hurts. You look for whatever you must have broken.',
    'There is a wall. Then you are on the other side of it. In a window across the street a screen goes dark, and someone comes out to the kitchen, where the others are.',
    'You can stay here. No limit is set.',
  ],
  ibrahim: [
    'You have risen, and no one else has had to. Even the left knee has withdrawn its objection.',
    'Walls and hedges admit you like any neighbour out for the evening. In one lit room a boy is explaining something at length. He is wrong about the facts. His father has put down the newspaper, and says, “Go on.”',
    'No time has been set. You may remain near them for as long as you wish.',
  ],
  ben: [
    'You are a little above the armchair. There were eleven books about this, and you cannot think of one line. Your back, which has opinions about that chair, has none.',
    'The shelves let you through without asking what you have read. In a window across the way someone has fallen asleep over a novel, and someone else is taking off their glasses for them.',
    'You can stay at that window as long as you like. You need not learn anything from it.',
  ],
  julia: [
    'You have left your own bed without an exit line. Not a twinge anywhere, and nobody to tell. Downstairs they are managing perfectly well without you, which you will forgive them.',
    'You go out through the wall, without a coat, and without kissing a single person at the door.',
    'It is evening, and the whole street has its lamps on. Nobody looks up. You would have done something about that hedge.',
    'In one window a table has gone quiet. Somebody is saying something, and eleven people have put down their forks.',
    'Stay as long as you like. It is not your party. Nobody is waiting for you to say goodnight.',
  ],
  olga: [
    'You are standing, after a fashion, above the armchair, and your knees have made no remark.',
    'Four floors of stairs, and you need none of them. The air has you by the elbow, like a polite young man.',
    'It is evening all down the street. In one window a telephone is ringing, and someone is running to it with wet hands.',
    'Sit by whichever window you like. Nobody will ask when you are leaving.',
  ],
  rosa: [
    'You are up, and you did not have to hold on to the table. You open your hands, all the way, and shut them, and open them.',
    'The wall gives like a curtain, and the garden after it. It is evening out here, though it was morning in there. Upstairs in the next house children are being sung to sleep, and are not even slightly asleep.',
    'You never asked anyone when they were going home. Stay near for as long as you wish.',
  ],
}

// [INVENTED] The dark about the light, as this life would put it. It is soft, and nothing is in it.
export const gates = {
  ana: 'Round the light it is dark, and soft, like the cupboard where the good tablecloths are kept.',
  peter: 'The dark on either side of it is soft. There is no lobby, and no name over the door.',
  tomas: 'Around the light it is dark the way a hall is dark between two pieces.',
  samuel: 'It is dark on both sides and soft underfoot. Your steps make no sound, and there is nobody to wake.',
  nina: 'It is dark round it, and soft, and very quiet. Nobody is looking to you to fill it.',
  esther: 'You know this sort of dark. It is the soft kind, with somebody awake in it.',
  david: 'Dark, on both sides. Soft. It is not asking for a password.',
  ibrahim: 'The dark beside the light is soft. There is no gallery in it.',
  ben: 'The dark here is soft. Nobody has underlined anything.',
  julia: 'It is dark all round the light, as soft as the wings of a theatre, and nobody is coughing.',
  olga: 'It is dark about the light, but a soft dark, like the inside of a good coat.',
  rosa: 'The dark on the way there is soft, like a room where children are pretending to be asleep.',
}

// How this life leaves, from the seat onward: [seconds of quiet after each line, { a line at the seat: more quiet after it },
// { a line once risen, counted from the wall: more quiet after it }]. Never even: some hurry on, and each falls silent once,
// where that person would. Moving, or E, ends any of it.
export const paces = {
  ana: [0.3, { 2: 5 }, { 0: 6 }], // busy to the last; then somebody else picks up the towel
  peter: [0.8, { 1: 7 }, { 1: 3 }], // feels for the next thing on the list
  tomas: [0.5, { 1: 1.5, 2: 4.5 }, { 1: 6 }], // the foot goes slower, and rests; later the wrong tune is let finish
  samuel: [0.2, { 0: 6 }, { 0: 4 }], // just for a minute
  nina: [1.2, { 0: 8 }, { 0: 3 }], // a whole minute without checking anything
  esther: [0.7, { 1: 2, 2: 7 }, { 1: 6 }], // listens as on a night round
  david: [0.4, { 0: 6 }, { 0: 4.5 }], // the next word does not come
  ibrahim: [1.6, { 2: 5 }, { 0: 0.5 }], // measured throughout
  ben: [0.9, { 1: 7 }, { 0: 5 }], // breathing, and listening to that
  julia: [0.1, { 4: 6 }, { 2: 7 }], // never lets a pause fall, until the table goes quiet
  olga: [0.6, { 0: 2.5, 1: 3, 2: 3.5 }, { 1: 5 }], // three rings
  rosa: [0.4, { 1: 5 }, { 1: 1 }], // the lamp goes out by itself
}

// [INVENTED] What someone says when they are asked a second time: [place, who, words]. It holds before and after every choice.
export const again = {
  ana: [[0, 'Mateo', 'It’s nothing, Mamá. Is there a dry towel?']],
  peter: [[0, 'Dana', 'Goodnight, Peter. That’s my lift.'], [1, 'Nurse', 'Take your time. Nobody’s waiting for the room.']],
  tomas: [[0, 'Ilse', 'From the top, then. The conga won’t play itself.'], [1, 'Lena', '(She is asleep.)']],
  samuel: [[0, 'Mrs Okafor', 'Two, Samuel! Red as my slippers!'], [1, 'Young nurse', 'I’m on again at two. …I’ll go in a minute.'], [2, 'Kofi', 'I’m on number six. Don’t tell me!']],
  nina: [[0, 'Colleague', 'Seven o’clock! You’re doing the toast!']],
  esther: [[0, 'Mr Aldous', 'Mm. Still there, are you? …Good.'], [1, 'Senior nurse', 'I’m drinking my tea, Esther. I see nothing.']],
  david: [[1, 'Priya', 'It’s all right. I’m only looking for my pen.']],
  ibrahim: [[0, 'Young man', 'Engines, sir. In pencil.'], [1, 'Young man', 'They let you stay till four, sir. …If you want.']],
  ben: [[1, 'Your brother', 'I’ve put sugar in yours. I couldn’t remember.']],
  julia: [[0, 'Marguerite', 'Would you pass me the bread, Jules? …Thank you.'], [1, 'Marguerite', 'Still here. So is your bag.']],
  olga: [[1, 'Girl next door', 'I have washed my hands. That’s just how they look.']],
  rosa: [[0, 'Boy', 'It’s still got the leaf. I checked.'], [2, 'Your daughter', 'I’m here, Mamá. Your hand’s lovely and warm.']],
}

// [INVENTED] Someone met later who knows how the turning point went: [place, who, { act, leave }]. Left undecided, their own line holds.
export const answers = {
  rosa: [[2, 'Your daughter', {
    act: 'I’m here, Mamá. He’s on the train, he’ll be here by noon. You rest. I’ve got your hand.',
    leave: 'I’m here, Mamá. I rang him last night. He asked how the beans are. I said, ask Mamá that yourself. …You rest. I’ve got your hand.',
  }]],
}

// [INVENTED] The review of the turning point, from the other side of it: { way: [which of the three, words] }. Where a way is
// missing, or nothing was decided, the review in presets.js holds, so that one may not assume either.
export const received = {
  tomas: {
    act: [1, 'Eight bars, hummed from the door. She breathes the way sleeping people breathe, in and out, in time.'],
  },
  samuel: {
    act: [1, 'She is telling her mother about a man called Ellis, and a corridor that got mopped four times. It is the first thing she has said on the telephone in ten minutes.'],
    leave: [1, 'She was ready for the things people say. There was only the crust, and somebody chewing.'],
  },
  nina: {
    act: [0, 'She was awake when it came. At breakfast she reads it to the cat: “For all of it.” The blue blouse is ironed, and lies ready.'],
  },
  david: {
    act: [2, 'He reads it twice. He types “Hello”, takes it out, puts it back with “Oh” in front, and goes to fill the kettle, at ten past two.'],
    leave: [2, 'It says that you are typing. It stops. It starts. He makes tea, and brings the screen into the kitchen to watch it.'],
  },
  ben: {
    act: [0, 'A hand lies open on the blanket, where there was none before. His own is sore, at the thumb. He takes the other with it all the same, and does not mention the thumb.'],
  },
  julia: {
    act: [0, 'Nobody at the table is eating any more. She has forgotten how she was going to put it. She puts it anyway.'],
    leave: [0, 'She laughs in the right place. She holds the rest until the car, where you turn off the engine and say nothing funny.'],
  },
  olga: {
    act: [0, 'Her eyes are shut so tight that her nose has moved. Her finger goes round twice, and comes down on a packet. You have not said a word.'],
    leave: [0, 'She has told her mother about Vera, and her teacher, and a man on the stairs. She has made Vera a little taller each time.'],
  },
  rosa: {
    act: [2, 'He reads it on the stairs. “I would like to see you.” He turns round again, to ask the woman at the kiosk what time the trains are.'],
  },
}

// [INVENTED] What becomes of words said to whoever has come in, in the terms of this life. Three things hold in each: they are not heard,
// nobody is at fault, and nothing is lost.
export const unheard = {
  ana: 'You say it across the kitchen. He does not hear, and it is neither his fault nor yours. It keeps, like supper for someone late, with a plate over it.',
  peter: 'You say it as you would have dictated it, and then as you meant it. It does not reach her. No one has slipped up, and not a word is struck out.',
  tomas: 'You say it, and it comes out in tune. She does not hear. Nobody has missed a cue. You still have all of it, down to the last bar.',
  samuel: 'You say it low, as you would outside a door at five in the morning. He does not hear. He has done nothing wrong, and nor have you. It will not be swept up. It stays where you put it.',
  nina: 'You say it out loud. It is not delivered, and nobody has left you on read. Every word is still there.',
  esther: 'You say it in your night voice. It is not heard, and nobody has neglected anything. You may enter it in the chart word for word, and sign it.',
  david: 'You say it. Out loud, first try. It does not arrive. No error on either side. Nothing was deleted.',
  ibrahim: 'You speak. He does not hear, and no fault is found with either party. Every word of it stands on the record.',
  ben: 'You say it in your own words, and quote nobody. It is not heard, and nobody is to blame. It is not lost, either. You could find the page.',
  julia: 'You say it, rather well. She does not hear a word, and it was not the delivery, and it was not the audience. It is all still yours. A good line keeps.',
  olga: 'You say it, and not quietly. She does not hear. The line is engaged, that is all, and no one has hung up on you. What is said stays said.',
  rosa: 'You say it, and it very nearly has a tune. She does not hear, and nobody has been naughty. You have it still, whole, like a bean you are keeping for the next row.',
}

// [INVENTED] Said on the way to the light. Going is the entrant's own choice, and so are stopping and turning back.
export const going = {
  ana: 'You are going because you want to. You may stop, or turn and look back. Nothing will boil over.',
  peter: 'This is your own decision, and it binds you to nothing. Stop when you like. Turn back when you like.',
  tomas: 'Nobody is counting you in. Go if you want to, rest for as many bars as you please, or turn back to the top.',
  samuel: 'You are walking because you feel like it. Stand still a while, if that is better. Turn back, if that is better. No door here locks behind you.',
  nina: 'You do not have to turn up for this. You are going because you feel like it. Stop, or turn back, and nobody will ask where you got to.',
  esther: 'You are going because you want to. You may stand still, or turn back. On this sheet “no” is as good as “yes”.',
  david: 'Moving is your choice. So is stopping. So is going back. Nothing here times out.',
  ibrahim: 'You proceed of your own free will. You may halt. You may turn back, and need give no reasons.',
  ben: 'You are walking, and no book told you to. You can stop. You can turn back a page, or all of them.',
  julia: 'This is your own entrance, if you want it. Linger, by all means. Or turn round and sweep straight back out. Nobody is holding the curtain.',
  olga: 'You go because it suits you. If it stops suiting you, stop. Or turn round. This is not the lift. It goes no further than you do.',
  rosa: 'You go because you like to, as one goes down to look at the beans. Stand a while. Turn back when you please. Nothing needs picking today.',
}

// [INVENTED] † An evening met again from the chair of whoever was on its other side (chair.js). `cup` and `plates` say what
// was chosen that evening. Nothing here judges it: the room is shown, and what was already loving in it.
export const chairs = {
  ana: {
    before: 'For about two minutes you sit where Mateo sat that evening. It may feel close. Nothing is asked of you, and you can leave at any moment.',
    arrive: 'This is his chair. From here the kitchen is mostly your back, and the water is loud.',
    plates: {
      washed: 'He counts the plates that are left. Four. You rack one. Three.',
      left: 'He counts the plates that are left. Four. The water runs, and it stays four.',
    },
    pan: 'There’s more in the pan.',
    cup: {
      act: 'Your cup stands in front of him, the chip turned to the wall. It is still warm.',
      leave: 'You drink yours standing up. For three swallows your shoulders come down, and he looks at nothing else.',
      none: 'Your cup is steaming under the lamp. Nobody has reached for it yet.',
    },
    still: 'The tap stops. This is the quiet he was waiting for.',
    says: 'Mamá… do you have a minute? …No. It’s nothing. It can wait.', // as she heard it (presets.js)
    chair: 'One chair is drawn out, and a place is laid in front of it. Nobody has sat there.',
    door: 'At the door he looks back. The place that is laid is his. You had set it first.',
  },
}
