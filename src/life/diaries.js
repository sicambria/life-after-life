// A diary for each life, to be read or left alone: who everybody is, how it came to this, and what was never said aloud.
// [INVENTED]. `who`: the people, in a line each. `pages`: [opens, when, words, kind]; a page opens with the room it belongs
// to (0, 1, 2), so nothing is told before it is lived. `act` and `leave` close the diary, after the choice of that life.
// A page never says which choice is the right one, and never how a life ends.
export const diaries = {
  ana: {
    who: [['Mateo', 'My son, thirty-four. He came back to his old room in spring.'], ['Inés', 'My sister, two years older. She lives in our mother’s house.'], ['Mamá', 'Our mother. I looked after her for nine years. She died twelve years ago.']],
    pages: [
      [0, 'Nine years old', 'Inés pedalled and I sat on the back with both feet out. We went into the ditch by the mill. We laughed so much that we could not get up. Mamá took a photograph of us before she looked at our knees.', 'photo'],
      [0, 'Twenty-eight', 'Eleven people at supper, and I had cooked for eight. I gave mine away and said I had eaten. Nobody noticed. I was proud of that. I think it became a habit.'],
      [0, 'Forty-seven', 'Mamá cannot be alone any more, so she has moved in with us. Inés says she would help if she lived nearer. She does live far away. I said it was no trouble. It is a great deal of trouble, and I told nobody.'],
      [0, 'Fifty-six', 'After the funeral Inés said she would like to live in the house. I said: “You came at Christmas. I was there every night for nine years.” She said: “You never once asked me to come.” She was right, and so was I. We have not spoken since.'],
      [0, 'This spring', 'Mateo is home again, with two suitcases and no ring. He says the flat was too big for one. I made soup. I did not ask, because I thought that asking would hurt him. He stays in the kitchen after supper and wipes things that are already dry.'],
      [1, 'The card, in full', 'Dear Inés, keep Mamá’s house. I only wanted us at one table again, the one with the burn from your iron. I was not angry about the walls. I was tired, and you were the only one I could be angry with. Your Ana. (I have not posted it. I keep looking for a better last line.)', 'letter'],
      [2, 'Late autumn', 'Mateo has taken two rooms near the station. He rings to ask how long to boil an egg, and he knows how long. My back is bad, so I let the stove go cold at noon. The neighbour brings broth. I think I know now what Mateo keeps trying to say. He wants me to sit down. It is not easy, to be looked after by one’s own boy. I am learning.'],
    ],
    act: ['Late autumn, a Monday', 'Inés stayed the night. We did not settle who was right. She asked how those nine years had been, and I told her, and it took until two. Then she told me what it was like to be the one who was never asked.'],
    leave: ['Late autumn, a Monday', 'I still have not rung Inés. I used to call that pride. I think now that I am afraid she will be kind. The card is on the table, where I see it. That is nearer than the hallway.'],
  },
  peter: {
    who: [['My father', 'Bricklayer, later a widower. Room 14, in the home I found for him.'], ['Dana', 'She keeps my calendar, and writes the cards that go with the flowers.'], ['The night nurse', 'The evenings on his corridor are hers. I do not know her name.']],
    pages: [
      [0, 'Ten years old', 'Father took me up the scaffolding on a Sunday. He laid my hand on a wall he had built and said: “Feel that? Dry.” He wears his watch four minutes fast. He says a man who is late has told someone they do not matter.'],
      [0, 'Twenty-six', 'One desk, rented by the month. Eleven letters sent and the first answer came today. I rang Father from the box on the corner. He said, “Then you’d better get on with it.” I heard him tell the whole landing before he had hung up.'],
      [0, 'Forty-four', 'Our first big building has a damp east wall. I knew it when we signed for it, and I signed. I have never told him. He asked to see it and I said the lift was broken.'],
      [0, 'Forty-nine, January', 'Father cannot manage the stairs any more. I found him the best home there is, and I paid for a new wing at the hospital beside it. He said, “That’s a lot of bricks, son.” I believe he meant: come and sit down. I had a car waiting.'],
      [0, 'Forty-nine, March', 'The home rings in the evening. It is never urgent. He only likes to hear how the day went. I send flowers every second Friday. Dana writes the cards, and she writes them better than I would. I have put “Father” in the calendar for Sunday.'],
      [1, 'What the nurse told me', 'He died on the Wednesday, in the afternoon, asleep. On Sundays he had the door propped open so that he could see down the corridor. I asked her if he had been angry. She said: “No. He used to say, he’ll be building something.”'],
      [2, 'Seventy-eight', 'For twenty-nine years I have worn his watch, and I have been early for everything. I sold the company to people who like it. Dana still comes on Sundays with the papers. We do the crossword and are both bad at it. I ask people more questions than I used to.'],
    ],
    act: ['Seventy-eight, a Sunday', 'I still think of that telephone call. It was twenty minutes and I talked about drains. He breathed and I could hear that he was listening. I was not there on the Wednesday. I was there on that evening. Both are true.'],
    leave: ['Seventy-eight, a Sunday', 'I wrote to him again today. I told him about the telephone, and about the east wall. It is odd how light one feels after telling a dead man about damp. I think he knew about the wall.'],
  },
  tomas: {
    who: [['Lena', 'My daughter. She lived with me every other week, and then went away to study.'], ['Marta', 'Lena’s mother. We parted when Lena was five, and stayed polite.'], ['Ilse', 'She has played beside me for thirty years and has heard me hum on the night bus.']],
    pages: [
      [0, 'Twelve years old', 'Uncle said: play something they know. So I did, and everyone danced, and he gave me a coin. Later I played one that I had made up. They were kind about it, and began to talk. I put it away. I still have the coin.'],
      [0, 'Thirty-nine', 'Lena is two and does not sleep. I walk her up and down and hum whatever comes. Tonight something came that had a shape. I wrote it down with one hand. Sixteen bars. I have put “For Lena, to sleep by” on the top.'],
      [0, 'Forty', 'Marta’s mother gave Lena a music box. It plays very evenly. Lena loves it. I thought, well, that is better made than mine. I folded my page and put it in the drawer. I meant to tidy up the last bar first.'],
      [0, 'Forty-two', 'Marta and I have parted. There was no shouting. She said, “You play at everyone’s wedding, Tomas, and at home you are silent.” I did not know what to answer, so I was silent.'],
      [0, 'Forty-eight', 'Nineteen songs every Saturday. People weep and thank me. Ilse asks, every Tuesday, for one of mine. I say next week. If they do not like the wedding songs, that is nothing to do with me. If they did not like mine, it would be.'],
      [1, 'On the back of the page', 'For Lena, to sleep by. In three, not too fast. If she is still awake at the end, begin again and go slower. The last bar is not right yet. Do not wait for it.', 'letter'],
      [2, 'Seventy-one', 'I have stopped playing weddings. My fingers are slow and it turns out that my own tunes do not mind. Lena is thirty-four. She builds bridges. She is coming to supper this evening and will be early, and I shall pretend not to have been at the window.'],
    ],
    act: ['Seventy-one, the same day', 'Lena remembers the tune. All these years she thought she had dreamed it. I had thought that eight bars from a doorway were hardly anything. I have copied out all sixteen for her. The last bar is still not right. I have left it so.'],
    leave: ['Seventy-one, the same day', 'I found the page in the attic, under the set lists. I am going to give it to her this evening as it is, with the crease. She is old enough to know that her father was shy. I expect she has known it for some time.'],
  },
  samuel: {
    who: [['Grace', 'My wife. She bakes on Thursdays, for us and for half the hospital.'], ['Kofi', 'Our grandson, nine. He does his homework at our table until his mother comes from work.'], ['Mrs Okafor', 'A patient on Ward Six. She grows tomatoes, and has a sister who eats them.'], ['Ellis', 'The first patient I lost. I was thirty-four.']],
    pages: [
      [0, 'Seventeen', 'Father cleans the station at night. I went with him. A gentleman stepped over his bucket and said nothing at all. Father said, “He didn’t see me. So I have to see him.” I did not understand it. I wrote it down so that I would.'],
      [0, 'Thirty-four', 'New work: porter, Ward Six. I push beds and mop floors. On the first day the nurse in charge said, “You needn’t talk to them.” By the second day I knew all the names. It is a long corridor when you do not know any.'],
      [0, 'Thirty-four, winter', 'Mr Ellis died at four this morning. I had told him I would come back with the paper. No one had thought to tell me. I mopped the corridor four times. In the end the night nurse took the mop out of my hand and gave me tea.'],
      [0, 'Fifty', 'A doctor asked what I do here. I said I clean. Grace was cross with me at supper. “You sit with frightened people,” she said. I said that it is not in the contract. She said, “Then who do they think is doing it?”'],
      [0, 'Sixty', 'Five more years. My knees say less. Mr Lindqvist in the end room has not spoken since his stroke. I tell him the football. If he can hear me, he has company. If he cannot, I have.'],
      [1, 'Note to myself, about the bench', 'The new ones go behind the laundry when it is too much. They think nobody knows. Take two cups. Do not say it gets easier. It does not get easier. You get more company.'],
      [2, 'Sixty-five', 'I have handed in my keys and kept the cap. Kofi asked if I was important at the hospital. I said I knew where everything was. He thought about it and said that is important. He is stuck on fractions, and so was I, at his age.'],
    ],
    act: ['Sixty-five, spring', 'The young nurse has a ward of her own. I had never told anyone about Ellis before that morning, not even Grace. I told Grace that evening. She said she had always known there was somebody, from the way I hold a mop.'],
    leave: ['Sixty-five, spring', 'I never did learn the young nurse’s name. That is not like me. She was crying and it did not seem the time. But somebody leaves bread on our step, and Grace says that one can tell a great deal from how a cloth is folded.'],
  },
  nina: {
    who: [['Mum', 'She brought me up on her own. She has been going to the clinic since summer.'], ['Theo', 'A friend. I once stood outside his door for an hour doing silly voices.'], ['The office', 'Thirty people who know my laugh, and one or two who know me.']],
    pages: [
      [0, 'Seven years old', 'The fair. I am on Mum’s shoulders and I can see everything: the big wheel, the sea, a man with a parrot. She says I am heavy. She does not put me down. On the back she has written: “N. said she could see tomorrow.”', 'photo'],
      [0, 'Twelve', 'Dad has moved out. Mum sat in the kitchen with the light off. I did my impression of the headmaster until she laughed. It took eleven minutes. I thought: so that is what I am for.'],
      [0, 'Twenty-nine', 'I ran a party for four hundred and not one of them stood alone. Afterwards I sat in the taxi and could not think of anyone to tell. I rang nobody. I sent eleven thank-you messages.'],
      [0, 'Forty-one, August', 'Mum has to have treatment. She told me at the bus stop, just as the bus came. “It’s only Thursdays,” she said. I said something funny. She laughed. I got on the bus, and I have thought about her face ever since.'],
      [0, 'Forty-one, October', 'I have been tired for weeks and keep meaning to have it looked at. Mum has asked me twice if I would sit with her. I send jokes. I am good at making a room feel better, and I cannot make this better. I do not know how to be in a room like that and just be in it.'],
      [1, 'Her message, all of it', 'The clinic is Thursday at 9. Will you sit with me, if you can? No need to bring anything. You don’t have to cheer me up, love. I’d just like to look up and see you there. If you’re busy I’ll be fine, they have a fish tank. Mum x', 'letter'],
      [2, 'Forty-one, a Thursday', 'I have not slept much. I have been up since four and have told no one a joke. It is cold and there is a blackbird. I keep thinking of the fair. She carried me for the whole afternoon and I never asked if her back hurt.'],
    ],
    act: ['The same Thursday', 'She wrote back at two in the morning. So we had both been awake, two streets apart, each being careful of the other. I have made tea. I do not know what I shall say. She said I do not have to say anything.'],
    leave: ['The same Thursday', 'I did not answer her that night. I turned the telephone over. Then I lay there and thought: I can answer forty people and not the one. I have her magazine. I shall tell her that I was afraid. I think she knows.'],
  },
  esther: {
    who: [['Mr Aldous', 'A patient. A retired signalman, eighty-one. He cannot sleep, and pretends that he can.'], ['His daughter', 'She lives abroad and rings the ward on Fridays.'], ['The senior nurse', 'We trained together. She has the day and I have the night.'], ['The cat', 'It is not mine. It thinks otherwise.']],
    pages: [
      [0, 'Eight years old', 'Gran was ill in the front room and I was sent up to bed. I came down again and held her hand. She said, “There’s a warm one.” In the morning they told me I should not have been there. I have wanted to be there ever since.'],
      [0, 'Thirty-one', 'First night on the ward. I like it better than the day. In the day people are patients. At three in the morning they are people. One asked me if there would be a morning. I said yes, and opened the blind to make sure.'],
      [0, 'Forty-five', 'I took both shifts again. On the way home I fell asleep on the bus and woke up at the terminus. The driver let me sleep. He said, “You looked as though you’d earned it.” I cried, and blamed it on the cold.'],
      [0, 'Fifty-two', 'I planted a rose for a patient. I told no one. Now there are eleven things in the garden that are really somebody. I do not think I am sad about them. I like to know how they are getting on.'],
      [0, 'Fifty-nine', 'The doctor says rest, as if it were a tablet. I have never said no to a shift. If I say no, somebody else is tired instead of me. No one ever taught us what to do about that.'],
      [1, 'Why I look at the rota', 'I looked up who would get the double if I did not. It is Mina, who has small twins. So I can be tired, or Mina can. I have been doing this sum for twenty-nine years. It never comes out, and I still think it is my fault.'],
      [2, 'Sixty, June', 'I work three nights now and no doubles. Mr Aldous died in April, in the early morning, with the window open. I planted the white one that week. The sweet peas did well. I sit down in the garden, on purpose, without a trowel. I am getting better at it.'],
    ],
    act: ['Sixty, June', 'His daughter wrote to ask who had stayed until it got light. She had been lying awake over it. I had thought of that hour as mine and his. It turns out that it was hers as well.'],
    leave: ['Sixty, June', 'His daughter wrote that he had liked my hands. I had sat with him until he slept, and then gone back to the other bed. I used to wonder whether I should have stayed longer. He slept. It was enough for him, and I am trying to let it be enough for me.'],
  },
  david: {
    who: [['Priya', 'She joined the team two years after me. She says things out loud.'], ['Mum', 'On her own since Dad died. I send money on the first of every month.'], ['Marek', 'A colleague in the evenings. He writes to the whole office when he cannot sleep.']],
    pages: [
      [0, 'Eleven years old', 'I mended the radio. Dad listened to it all evening and said nothing. I waited. At bedtime he put his hand on the radio and patted it. I decided that this was for me. I still think so.'],
      [0, 'Twenty-three', 'There is a kind of work where you can help thousands of people and never have to stand in a room with them. I think I have found my work.'],
      [0, 'Forty-six', 'Dad’s funeral. Everyone said what he was like. I had it all ready in my head, and then I said, “He was good with radios.” Mum squeezed my arm. I set up a payment for her the same night. It is on the first of the month, so that she can rely on it.'],
      [0, 'Fifty-three, March', 'I broke something, in one line, on a Friday. It was down for six hours. Priya was on duty, so her name went on the report. I noticed on the Monday. I meant to say so at once. Then it was Tuesday.'],
      [0, 'Fifty-three, May', 'I have found a way to repair it for good. Eleven lines. I could put “author unknown” and nobody would ask. Priya no longer eats lunch with the others. I have sent her half my bonus. It does not seem to have helped.'],
      [1, 'What I practised', 'It was mine. (Three words. I have said them to the mirror, to the kettle and to the car. In the mirror it takes two seconds. In that room there are nine people and an air conditioner.)'],
      [2, 'Fifty-five', 'Priya and I have lunch on Mondays. She told me that the money had made her angry. She would have liked the sentence sooner. I had not thought that a sentence could be worth more. I want to go and see Mum on a Saturday. I am writing to ask if I may.'],
    ],
    act: ['Fifty-five, a Friday', 'Marek comes round on Fridays. Two years ago he asked if anyone was up, and I wrote that I was. That is all I did. He says that he had been counting to a hundred before switching off. We do not talk about it much. We play chess.'],
    leave: ['Fifty-five, a Friday', 'I found Marek’s old message, the one from that night. I had written three answers and sent none. So I sent one now. I said I had seen it at the time. That was the hard part to write. He answered within a minute.'],
  },
  ibrahim: {
    who: [['Karim', 'My son, forty-four. An engineer, four hours away. We have not spoken properly for eleven years.'], ['Salma', 'My wife. She died when Karim was twenty. She used to translate us to each other.'], ['The young man', 'Yusuf, from court three. He was nineteen.']],
    pages: [
      [0, 'Fourteen', 'Father ran the house by a bell. When he was pleased, he was silent. When he was not pleased, he was also silent. I decided that I should at least be fair. I did not see that one can be fair and still be a bell.'],
      [0, 'Thirty-seven', 'Karim and the kite. The wind was good. I showed him the proper way to hold the string, and he held it properly, and the kite came down. Salma took a photograph just before. She said, “You could have watched.”', 'photo'],
      [0, 'Forty-three', 'At supper Karim raised his hand before he spoke. He is fifteen. I thought it was a joke and nearly praised it. Then I saw Salma’s face. I ought to have said something. I asked him to pass the salt.'],
      [0, 'Forty-eight', 'Salma is gone. The house is full of people whom I have lent a room to. They say that I am kind. Karim heard one of them say it, on the stairs, and laughed. It was not an unkind laugh. He left for the north that autumn.'],
      [0, 'Sixty-one', 'Karim rang to tell me he had changed his work. I asked four questions, one after the other. He said, “Baba, I am not in the dock,” and he put the telephone down gently. I had only wanted to know if he was happy. I did not ask that one.'],
      [1, 'The tenth draft', 'Dear Karim, further to our conversation of eleven years ago. (I have stopped there. It is how I write to counsel. I have a thousand sentences for strangers and I cannot find the first one for you.)', 'letter'],
      [2, 'Seventy-two', 'I have moved to a small flat, where I can hear other people’s spoons. Yusuf wrote. He mends engines on the ferries. He asked after my son, as if we had both been waiting for news. The letter to Karim went on Monday. I walked to the box myself.'],
    ],
    act: ['Seventy-two, the same week', 'I wrote “I was wrong.” I did not explain it. Explaining is what I always did. If he wants to know what I meant, he can ask me, and I shall let him finish the question.'],
    leave: ['Seventy-two, the same week', 'The letter is correct in every point. I left one thing out, and I know that he will see the gap, because he is my son and reads the backs of pages. Perhaps a gap is also a way of saying it.'],
  },
  ben: {
    who: [['Dad', 'He mended fences and tractors, and anything that was brought to him. Ninety-three.'], ['Frank', 'My younger brother. He lives five minutes from Dad and does the shopping.'], ['Next door', 'Her fence fell on my side. That is how we met.']],
    pages: [
      [0, 'Seventeen', 'It rained, and I went into the library to stay dry. I took out a book because of its cover. It said that there is a way to be at peace. I read it at the bus stop and let three buses go. I have to find out how.'],
      [0, 'Thirty-two', 'Six months in the mountains. I wrote to Dad about emptiness. He wrote back: “Glad you’re well. The gate’s hung. Come when you like.” I thought that he had not understood my letter.'],
      [0, 'Forty-nine', 'Mum’s funeral. I read something wise and people said how much it helped. Dad stood by the wall. Frank stood next to him. I saw that Frank was holding his sleeve. I had not thought of that, and I had thought of a great deal.'],
      [0, 'Sixty-six', 'Friends still come to me when things go wrong. I lend them a book. They always give it back and say thank you. Lately I have begun to wonder what they had come for.'],
      [0, 'Sixty-seven, November', 'Frank says that Dad sleeps a lot and asks for me. I said that I would come after the retreat. I need to be calm first. Frank said, “He’s not asking for you calm, Ben.” I have written that down. I think I shall find it useful.'],
      [1, 'The message, when I played it', '“Ben, it’s Frank. He’s had a bad night. No, he’s all right now. He wants to know if you’ve found it yet, he says to tell you there’s soup. I don’t know what I’m meant to say to you. Just come, will you? He keeps his slippers by the door, in case it’s you. …There’s soup.”', 'letter'],
      [2, 'Seventy', 'Dad died that December. I was in the room. I am giving the books away, a box at a time. I am not cross with them. They were good company. I do the neighbour’s fence on Saturdays and she says that I hold a plank well.'],
    ],
    act: ['Seventy, a Saturday', '“There you are,” he said. I had gone all over the world to hear that sentence, and he used to say it whenever I came in from the yard. He did not ask what I had found. I think that he could see I had just arrived.'],
    leave: ['Seventy, a Saturday', 'I told him that I was sorry I was late. He did not know what I meant. We talked about gateposts until it got dark. I had been so sure there was something to forgive. He was only glad to have somebody to talk to.'],
  },
  julia: {
    who: [['Marguerite', 'My oldest friend. We shared a desk at school. She dries the glasses.'], ['The widower', 'Arthur. He sits near the door in case he wants to leave. He has never left.'], ['My table', 'Twelve chairs, and one more from the kitchen.']],
    pages: [
      [0, 'Six years old', 'Mother and Father do not speak at table. You can hear the forks. Tonight I put a pea on my nose and said good evening. Father laughed. Mother laughed. It was as if somebody had opened a window. I shall do it again tomorrow.'],
      [0, 'Twenty', 'My first dinner. Five people, four plates. Marguerite ate out of the lid. Everyone stayed until three. I looked round and nobody was silent, and I thought: I can do this for the rest of my life.'],
      [0, 'Thirty-eight', 'Marguerite’s marriage ended today. She came to dinner all the same. I sat her beside the man with the parrots and she laughed all evening. She stayed behind to dry the glasses. She said, “You never asked.” I said, “Asked what?” And then I told her a story.'],
      [0, 'Fifty-one', 'The ferry story again. They ask for it now. The ferryman loses his hat, and the hat arrives before the ferry does. It is not even true. We missed that ferry. Marguerite and I sat on the quay all night, and she told me she was frightened of growing old alone. I leave that part out.'],
      [0, 'Fifty-nine', 'Marguerite has been having tests. She mentioned it on the stairs, with her arms full of coats. I said, “We’ll have none of that before pudding.” She smiled. I have been hearing myself say it for four days.'],
      [1, 'Nine days', 'They want to see me as well now. Same clinic, same letter, a different name on it. Marguerite’s was caught early, and she is well again. I have told nobody about mine. I asked her to come with me “for the outing”. She put on her good coat and did not ask.'],
      [2, 'Sixty', 'So I am the one in bed, and they are all downstairs. They come up one at a time. I had always thought that people came for the stories. Marguerite says they came because I knew when their mothers were ill. She says it was never the ferry.'],
    ],
    act: ['Sixty, a Sunday', 'I keep going back to the evening when I put my glass down. The kitchen went so quiet. I was sure that I had ruined it. Then she told us, and Arthur got up from his chair by the door and came and sat with her. Nobody went home until three.'],
    leave: ['Sixty, a Sunday', 'I told the ferry that evening. I was very good. Then I drove her home, and at her gate I turned off the engine and asked. She talked for two hours. I had never known that one could be cold and not want to go in.'],
  },
  olga: {
    who: [['Vera', 'My sister, eighty-one. She lives by the sea, a day’s journey away.'], ['Pavel', 'My husband. He whistled. He died twenty years ago.'], ['Lida', 'My granddaughter. She worries, and buys me things with buttons.'], ['Katya', 'The girl next door, seven. She knocks twice.']],
    pages: [
      [0, 'Twenty-two', 'Two weeks at the sea with Vera. A man with a camera made us stand still, and the sun was in our eyes. She squinted at the sun and I at her. She said, “When we are old we’ll live here and be terrible.” I said yes. We shook hands on it.', 'photo'],
      [0, 'Thirty', 'Four coats out of one. Mine was Mother’s, then I cut it down for the eldest, then for the next. What was left over became mittens. Seven of us on one key. When I wanted to think, I went out and hung up washing that was already dry.'],
      [0, 'Sixty-four', 'Pavel died in March. After that Vera rang every Sunday at five. We talked about nothing: soup, knees, the price of fish. I never told her that I sat down by the telephone at four.'],
      [0, 'Seventy-eight', 'Vera and I quarrelled. It was about a brooch, or about who had been asked to Lida’s wedding first. She said, “You always know best.” I said, “Somebody has to.” She did not ring the next Sunday. I thought, let her be the one.'],
      [0, 'Eighty-three', 'Five years of Sundays. I sit down at four all the same. I have her number in my fingers. I am not angry any more. It is just that after so long one would need a reason to ring, and I have not got one.'],
      [1, 'Inside the lid of the seed tin', 'Sweet peas. Nick each one with a knife. Soak them overnight. Plant them as deep as your finger, up to the first joint. Talk to them if you like, they don’t mind. Don’t wait for the right day, Olya. V.', 'letter'],
      [2, 'Eighty-four, June', 'Katya asked me why I do not ring my sister. I explained it to her, from the beginning. She listened to the end. Then she said, “But do you want to?” I have been thinking about it since Wednesday.'],
    ],
    act: ['Eighty-four, June', 'We planted a seed that nobody can read. I had been waiting three springs to do it properly. Katya did it with her eyes shut. It has come up. I do not know what it is, and I look at it ten times a day.'],
    leave: ['Eighty-four, June', 'We planted sweet peas, and I told Katya about Vera all afternoon. I had not said her name aloud for five years. I had thought it would hurt. It was like finding a room in the flat that I had forgotten to heat.'],
  },
  rosa: {
    who: [['Daniel', 'My son, fifty. He works in a city with very many windows. We write.'], ['Elena', 'My daughter. She lives nearby and comes on Sundays.'], ['The children', 'Seven of them this year. None of them are mine, and all of them are.'], ['Hugo', 'My husband. He came for one year’s work, as I did. He died young.']],
    pages: [
      [0, 'Twenty-six', 'We have rented this flat for one year. There is a yard behind it with nothing in it but a broken pram. I have put in some beans, so as to have something to look at. Hugo laughed. He said, “You are planting as if we were staying.”'],
      [0, 'Thirty-eight', 'Hugo died in February. I did not want to see anyone. A small boy from the second floor knocked, and asked if the beans were ready. It was February. I took him down and showed him the bare earth, and we talked about beans for an hour.'],
      [0, 'Forty-one', 'Daniel is twelve. He has made up a verse for the counting song, with a goat in it. He sings it at the top of his voice on the stairs. He says that when he is grown up he will live in the tallest house in the world.'],
      [0, 'Fifty-one', 'Daniel has left for good. We quarrelled at the door. He said, “You have time for every child in this building.” I said, “They need me.” He said, “I know.” I shut the door because of the draught. He thought it was because of him.'],
      [0, 'Seventy', 'I write every Sunday. I tell him the weather. I ought to write: that day it was only the draught. It looks so small on paper. So I draw a door at the bottom, open. Perhaps he knows what it means. He has never asked.'],
      [1, 'A letter to Daniel, any Sunday', 'My dear Daniel, it has rained since Tuesday. The little one from the third floor has lost a tooth and found it again. The beans are up, and crooked. I sing them your goat. Eat something warm. Your Mamá. (And then the door.)', 'letter'],
      [2, 'Seventy-nine', 'Elena has come to stay, and says it is only for a few days. She has moved the chair three times. She thinks I have not noticed. The children sing under the window, very loudly, so that I can rest. I have everything here. I should like to see my boy.'],
    ],
    act: ['Seventy-nine, a Monday', 'Daniel is coming. I asked him, in plain words, on a Sunday, and he answered by return. Twenty-eight years of weather, and then one sentence. I am not sorry about the weather. I think he was glad to have that as well.'],
    leave: ['Seventy-nine, a Monday', 'I sent him the weather again. Afterwards I took a new sheet and wrote the other thing on it. It is short. Elena knows where it is. I have drawn the door very large this time, so that it fills the page.'],
  },
}
/** Things in the rooms about which a page says more: thing → page. */
export const LINKS = {
  ana: { photo: 0, card: 5 }, peter: { watch: 0, door: 5 }, tomas: { sheet: 5 }, samuel: { flask: 5 }, nina: { photo: 0, phone: 5 }, esther: { rota: 5 },
  david: { report: 5 }, ibrahim: { letter: 5, photo: 1 }, ben: {}, julia: { letter: 5 }, olga: { photo: 0, tin: 5 }, rosa: { letters: 5 },
}
/** What of a diary is open: `at` is the furthest room reached, `turn` how the life's own question was answered. */
export const opened = (id, at, turn) => {
  const d = diaries[id]
  if (!d) return []
  return [...d.pages.filter(([n]) => n <= at), ...(at >= 2 && d[turn] ? [[2, ...d[turn]]] : [])]
}
