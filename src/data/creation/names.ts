/** Pools culturais de nomes para o gerador. Nomes comuns e reais; nenhum nome canônico. */
export interface NameCulture {
  id: string;
  label: string;
  female: readonly string[];
  male: readonly string[];
  surnames: readonly string[];
}

export const NAME_CULTURES: readonly NameCulture[] = [
  { id: 'lusophone', label: 'Lusófona',
    female: ['Ana', 'Beatriz', 'Clara', 'Helena', 'Isabela', 'Júlia', 'Larissa', 'Mariana', 'Rafaela', 'Yasmin'],
    male: ['Arthur', 'Bruno', 'Caio', 'Davi', 'Gabriel', 'João', 'Lucas', 'Mateus', 'Rafael', 'Thiago'],
    surnames: ['Almeida', 'Barbosa', 'Carvalho', 'Costa', 'Ferreira', 'Lima', 'Moreira', 'Nogueira', 'Ribeiro', 'Teixeira'] },
  { id: 'british', label: 'Britânica',
    female: ['Alice', 'Charlotte', 'Eleanor', 'Emily', 'Grace', 'Harriet', 'Lucy', 'Matilda', 'Rose', 'Sophie'],
    male: ['Alfred', 'Arthur', 'Edmund', 'Henry', 'Jack', 'Oliver', 'Oscar', 'Samuel', 'Thomas', 'William'],
    surnames: ['Ashworth', 'Bramley', 'Carter', 'Fairfax', 'Hartley', 'Pembroke', 'Thornton', 'Whitlock', 'Winslow', 'Yardley'] },
  { id: 'irish', label: 'Irlandesa',
    female: ['Aoife', 'Ciara', 'Clodagh', 'Niamh', 'Orla', 'Saoirse', 'Siobhan'],
    male: ['Cian', 'Conor', 'Declan', 'Eoin', 'Liam', 'Niall', 'Ronan'],
    surnames: ['Byrne', 'Doyle', 'Gallagher', 'Kavanagh', 'Murphy', 'O’Connell', 'Quinn'] },
  { id: 'french', label: 'Francesa',
    female: ['Amélie', 'Camille', 'Céline', 'Élodie', 'Juliette', 'Manon', 'Margaux'],
    male: ['Antoine', 'Bastien', 'Étienne', 'Julien', 'Lucien', 'Mathis', 'Théo'],
    surnames: ['Beaumont', 'Duval', 'Fontaine', 'Lefèvre', 'Marchand', 'Moreau', 'Rousseau'] },
  { id: 'german', label: 'Germânica',
    female: ['Anja', 'Greta', 'Hanna', 'Ilse', 'Lena', 'Marlene', 'Frieda'],
    male: ['Anton', 'Emil', 'Felix', 'Johann', 'Konrad', 'Lukas', 'Matthias'],
    surnames: ['Becker', 'Brandt', 'Hoffmann', 'Keller', 'Richter', 'Vogel', 'Wagner'] },
  { id: 'slavic', label: 'Eslava',
    female: ['Anastasia', 'Darya', 'Elena', 'Irina', 'Milena', 'Svetla', 'Vesna'],
    male: ['Aleksandar', 'Boris', 'Dmitri', 'Ivan', 'Nikolai', 'Stefan', 'Yuri'],
    surnames: ['Dimitrov', 'Ivanova', 'Kozlov', 'Novak', 'Petrov', 'Sokolov', 'Volkov'] },
  { id: 'hispanic', label: 'Hispânica',
    female: ['Camila', 'Carmen', 'Daniela', 'Lucía', 'Paula', 'Valentina', 'Ximena'],
    male: ['Alejandro', 'Diego', 'Javier', 'Mateo', 'Santiago', 'Sebastián', 'Tomás'],
    surnames: ['Castillo', 'Delgado', 'Fernández', 'Guerrero', 'Morales', 'Navarro', 'Vargas'] },
  { id: 'italian', label: 'Italiana',
    female: ['Chiara', 'Francesca', 'Giulia', 'Lucia', 'Martina', 'Sofia'],
    male: ['Alessandro', 'Giacomo', 'Lorenzo', 'Marco', 'Matteo', 'Pietro'],
    surnames: ['Bianchi', 'Conti', 'Esposito', 'Ferri', 'Ricci', 'Romano'] },
  { id: 'japanese', label: 'Japonesa',
    female: ['Akane', 'Haruka', 'Mei', 'Sakura', 'Yui', 'Yuna'],
    male: ['Haruto', 'Kaito', 'Ren', 'Sora', 'Takumi', 'Yuto'],
    surnames: ['Fujita', 'Kobayashi', 'Matsumoto', 'Nakamura', 'Sato', 'Tanaka'] },
  { id: 'chinese', label: 'Chinesa',
    female: ['Jia', 'Lan', 'Mei', 'Xiu', 'Yan', 'Ying'],
    male: ['Hao', 'Jun', 'Lei', 'Ming', 'Wei', 'Zhen'],
    surnames: ['Chen', 'Huang', 'Li', 'Liu', 'Wang', 'Zhao'] },
  { id: 'indian', label: 'Indiana',
    female: ['Aditi', 'Ananya', 'Diya', 'Kavya', 'Meera', 'Priya'],
    male: ['Arjun', 'Dev', 'Ishaan', 'Kabir', 'Rohan', 'Vikram'],
    surnames: ['Iyer', 'Kapoor', 'Mehta', 'Nair', 'Rao', 'Sharma'] },
  { id: 'nigerian', label: 'Nigeriana',
    female: ['Adaeze', 'Chiamaka', 'Folake', 'Ngozi', 'Temitope', 'Zainab'],
    male: ['Chidi', 'Emeka', 'Femi', 'Kunle', 'Obinna', 'Tunde'],
    surnames: ['Adeyemi', 'Balogun', 'Eze', 'Nwosu', 'Okafor', 'Okonkwo'] },
  { id: 'arabic', label: 'Árabe',
    female: ['Amira', 'Farah', 'Layla', 'Nour', 'Salma', 'Yasmin'],
    male: ['Karim', 'Khalil', 'Omar', 'Samir', 'Tarek', 'Youssef'],
    surnames: ['Haddad', 'Mansour', 'Nasser', 'Saleh', 'Tawfik', 'Zaki'] },
];

export const findNameCulture = (id: string): NameCulture =>
  NAME_CULTURES.find((c) => c.id === id) ?? (NAME_CULTURES[1] as NameCulture);
