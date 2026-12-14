import { BOOK_LIST, MOVIE_LIST } from '../pirate/data';
import CinematicOverlay from './CinematicOverlay';
import type { RoomQuote } from './types';

type QuoteCardProps = {
  quote: RoomQuote | null;
  onClose: () => void;
};

const MOVIE_QUOTES = [
  'Age can wither me, Noodles. We\'re both getting old. All that we have left now are our memories. / 岁月催人老。我们都老了，现在只剩下回忆。',
  'Winter comes, you wish it was summer. Summer comes, you live in dread of winter. That\'s why we never tire of travel. / 冬天来了，你渴望夏天；夏天来了，你又害怕冬天。因此我们从不厌倦旅行。',
  '那时候，好像永远是夏天，太阳总是有空出来伴随着我，阳光充足，太亮，使得眼前一阵阵发黑。',
  'Love is the one thing we\'re capable of perceiving that transcends dimensions of time and space. / 爱是一种力量，让我们穿越时空感受它的存在。',
  'Even the smallest person can change the course of the future. / 即使是最渺小的人，也能改变未来的进程。',
];

const BOOK_QUOTES = [
  '诚实的生活方式其实是按照自己身体的意愿行事，饿的时候才吃饭，爱的时候不必撒谎。',
  '一个不成熟的人的标志是他愿意为了某个理由而轰轰烈烈地死去，而一个成熟的人的标志是他愿意为了某个理由而谦恭地活下去。',
  '本质的东西，用眼睛是看不见的。',
  '满地都是六便士，他却抬头看见了月亮。',
  '成功只有一个——按照自己的方式，去度过人生。',
];

const QuoteCard = ({ quote, onClose }: QuoteCardProps) => {
  if (!quote) return null;
  const isMovie = quote.type === 'movie';
  const item = (isMovie ? MOVIE_LIST : BOOK_LIST).items[quote.index];
  const text = (isMovie ? MOVIE_QUOTES : BOOK_QUOTES)[quote.index];

  return (
    <CinematicOverlay
      kind="quote"
      label={`${item.name}经典台词`}
      onClose={onClose}
      className="quote-overlay"
      quoteType={quote.type}
      quoteIndex={quote.index}
    >
      <article className="quote-card">
        <img className="quote-cover" src={item.cover} alt={`${item.name}封面`} />
        <div className="quote-copy">
          <p className="quote-kicker">{isMovie ? 'MOVIE MEMORY' : 'BOOK MEMORY'}</p>
          <h2>{item.name}</h2>
          <p className="quote-text">{text}</p>
        </div>
      </article>
    </CinematicOverlay>
  );
};

export default QuoteCard;
