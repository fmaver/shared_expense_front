export interface Category {
  name: string;
}

export type PaymentType = 'debit' | 'credit';

export interface SplitStrategy {
  type: 'equal' | 'percentage' | 'exact';
  percentages?: Record<string, number> | null;
  participantIds?: number[] | null;
  amounts?: Record<string, number> | null;
}

export interface ExpenseCreate {
  description: string;
  amount: number;
  date: string;
  category: Category;
  payerId: number;
  paymentType: PaymentType;
  installments: number;
  splitStrategy: SplitStrategy;
  currency?: string;
}

/** Un posible duplicado, y el grupo donde está (puede no ser el que se está cargando). */
export type SimilarExpense = ExpenseResponse & {
  groupId?: number | null;
  groupName?: string | null;
  isPersonal?: boolean;
};

export interface ExpenseResponse extends Omit<ExpenseCreate, 'category'> {
  id: number;
  category: string;
  installmentNo: number;
  parentExpenseId?: number | null;
  recurringTemplateId?: number | null;
  currency?: string;
}

export interface RecurringGroupExpenseCreate {
  description: string;
  amount: number;
  category: string;
  payerId: number;
  paymentType: 'debit' | 'credit';
  splitStrategy: SplitStrategy;
  startYear: number;
  startMonth: number;
  currency?: string;
}

export interface RecurringGroupExpenseUpdate {
  description?: string;
  amount?: number;
  category?: string;
  payerId?: number;
  paymentType?: 'debit' | 'credit';
  splitStrategy?: SplitStrategy;
  startYear?: number;
  startMonth?: number;
  active?: boolean;
}

export interface RecurringGroupExpenseResponse extends RecurringGroupExpenseCreate {
  id: number;
  groupId: number;
  active: boolean;
}

export interface CategoryWithEmoji extends Category {
  emoji: string;
}

export interface Member {
  id: number;
  name: string;
  telephone: string;
}

export interface DebtTransfer {
  fromMemberId: number;
  toMemberId: number;
  amount: number;
}

export interface MonthlyBalanceResponse {
  year: number;
  month: number;
  expenses: ExpenseResponse[];
  balances: Record<string, number>;
  isSettled: boolean;
  transfers: DebtTransfer[];
}

export interface ClaimableMember {
  memberId: number;
  name: string;
}

export interface GroupMember {
  memberId: number;
  name: string;
  email?: string | null;
  telephone?: string | null;
  isStub?: boolean;
  joinedAt?: string | null;
}

export type InvitationChannel = 'email' | 'phone';
export type InvitationStatus = 'pending' | 'accepted' | 'expired' | 'revoked';

export interface Invitation {
  id: number;
  groupId: number;
  groupName: string;
  inviterName: string;
  channel: InvitationChannel;
  target: string;
  status: InvitationStatus;
  createdAt: string;
  expiresAt: string;
  shareUrl: string;
}

export interface InvitationResolveResponse {
  groupName: string;
  inviterName: string;
  knownName?: string | null;
  knownEmail?: string | null;
  knownPhone?: string | null;
  requiresEmail: boolean;
  requiresPassword: boolean;
  isExistingMember: boolean;
  status: InvitationStatus;
}

export interface GroupJoinLink {
  token: string;
  url: string;
  createdAt: string;
}

export interface GroupJoinResolveResponse {
  groupName: string;
  inviterName?: string | null;
  /** Members tracked by name alone that the joiner may claim as themselves. */
  claimableMembers?: ClaimableMember[];
  /** True when the authenticated caller already belongs to this group. */
  alreadyMember?: boolean;
}

/** A whole group's balance with months collapsed — used by one-time groups. */
export interface AggregateBalanceResponse {
  groupId: number;
  expenses: ExpenseResponse[];
  balances: Record<string, number>;
  isSettled: boolean;
  transfers: DebtTransfer[];
}

export type GroupStatus = 'active' | 'closed' | 'deleted';
export type GroupType = 'regular' | 'personal' | 'one_time';

/** The types a user can actually create — 'personal' is made server-side only. */
export type CreatableGroupType = 'regular' | 'one_time';

export interface Group {
  id: number;
  name: string;
  status: GroupStatus;
  groupType: GroupType;
  createdAt?: string | null;
  members: GroupMember[];
}

// Personal income types
export interface RecurringIncomeResponse {
  id: number;
  ownerMemberId: number;
  personalGroupId: number;
  label: string;
  amount: number;
  currency?: string;
  active: boolean;
  startYear?: number | null;
  startMonth?: number | null;
  createdAt?: string | null;
  updatedAt?: string | null;
}

export interface IncomeInstanceResponse {
  id: number;
  personalGroupId: number;
  ownerMemberId: number;
  year: number;
  month: number;
  source: 'recurring' | 'variable';
  /** El día en que entró ("YYYY-MM-DD"). Los recurrentes no tienen; en un puntual, null = no se sabe. */
  incomeDate?: string | null;
  recurringIncomeId?: number | null;
  label: string;
  amount: number;
  currency?: string;
}

export interface GroupBalanceItem {
  sourceGroupId: number;
  sourceGroupName: string;
  netBalance: number;   // positive = creditor (will receive), negative = debtor (will pay)
  isSettled: boolean;
}

/** Tu saldo en un grupo sumando todos los meses sin saldar, hasta el actual. */
export interface OutstandingBalanceItem {
  sourceGroupId: number;
  sourceGroupName: string;
  netBalance: number;
  /** Sólo los meses donde debés o te deben, del más viejo al más nuevo. */
  months: { year: number; month: number; netBalance: number }[];
}

export interface MirroredShareItem {
  sourceGroupId: number;
  sourceGroupName: string;
  sourceExpenseId: number;
  description: string;
  category: string;
  date: string;
  shareAmount: number;
  payerAmount: number;  // full expense amount paid by owner (0 if someone else paid)
  status: 'pending' | 'realized';
  installmentNo: number;
  installments: number;
  payerId: number;
  payerName: string;
  isRecurring: boolean;
}

export interface PersonalLedgerResponse {
  year: number;
  month: number;
  totalIncome: number;
  incomes: IncomeInstanceResponse[];
  totalPersonalExpenses: number;
  personalExpenses: ExpenseResponse[];
  totalSharesPending: number;
  totalSharesRealized: number;
  mirroredShares: MirroredShareItem[];
  recurringPersonalExpenses: RecurringPersonalExpenseInstanceResponse[];
  groupBalances: GroupBalanceItem[];
  totalPaidAsPayerUnsettled: number;
  projectedBalance: number;
  realizedBalance: number;
  currentBalance: number;
  pendingSettlementsTotal: number;
  /** A hoy, no al mes pedido: incluye los meses anteriores que quedaron sin saldar. */
  outstandingBalances: OutstandingBalanceItem[];
  outstandingTotal: number;
  /** ARS por USD con que el backend calculó los totales (los `mirroredShares` ya vienen en ARS). */
  usdRate?: number;
}

export interface RecurringIncomeCreate {
  label: string;
  amount: number;
  startYear: number;
  startMonth: number;
  currency?: string;
}

export interface RecurringIncomeUpdate {
  label?: string;
  amount?: number;
  active?: boolean;
  currency?: string;
}

export interface VariableIncomeCreate {
  incomeDate: string;
  year: number;
  month: number;
  label: string;
  amount: number;
  currency?: string;
}

export interface VariableIncomeUpdate {
  /** Lo pasa al mes de ese día. */
  incomeDate?: string;
  label?: string;
  amount?: number;
  currency?: string;
}

export interface RecurringPersonalExpenseCreate {
  label: string;
  amount: number;
  categoryName: string;
  startYear?: number;
  startMonth?: number;
  currency?: string;
}

export interface RecurringPersonalExpenseUpdate {
  label?: string;
  amount?: number;
  categoryName?: string;
  active?: boolean;
  currency?: string;
}

export interface RecurringPersonalExpenseResponse {
  id: number;
  personalGroupId: number;
  ownerMemberId: number;
  label: string;
  amount: number;
  currency?: string;
  categoryName: string;
  active: boolean;
  startYear?: number | null;
  startMonth?: number | null;
  createdAt?: string | null;
  updatedAt?: string | null;
}

export interface RecurringPersonalExpenseInstanceResponse {
  id: number;
  personalGroupId: number;
  recurringExpenseId: number;
  year: number;
  month: number;
  label: string;
  amount: number;
  currency?: string;
  categoryName: string;
}

export interface DueDate {
  id: number;
  groupId: number;
  label: string;
  categoryName: string;
  dayOfMonth: number;
  everyNMonths: number;
  anchorYear: number;
  anchorMonth: number;
  notifyDaysBefore: number;
  active: boolean;
}

export interface DueDateInput {
  label: string;
  dayOfMonth: number;
  everyNMonths: number;
  anchorYear: number;
  anchorMonth: number;
  notifyDaysBefore: number;
}

export interface ExpenseSearchResult {
  /** `income`: un mes de un ingreso (recurrente o variable), sin fecha, sólo en la búsqueda general. */
  kind: 'expense' | 'recurring_personal' | 'income';
  id: number;
  parentExpenseId: number | null;
  description: string;
  amount: number;
  currency: string;
  yourShare: number | null;
  date: string | null;
  category: string;
  groupId: number;
  groupName: string;
  groupType: GroupType;
  payerId: number | null;
  payerName: string;
  /** Quién recibió la plata, en un préstamo o un pago al saldar. */
  receiverName?: string | null;
  installmentNo: number;
  installments: number;
  periodYear: number;
  periodMonth: number;
  periodSettled: boolean | null;
  /** Plantilla de la que salió la fila (gasto recurrente del grupo, fijo personal o ingreso
   *  recurrente): todas las filas con la misma, y del mismo `kind`, son un solo recurrente. null
   *  para lo demás. */
  recurringTemplateId: number | null;
}

export interface ExpenseSearchResponse {
  results: ExpenseSearchResult[];
  hasMore: boolean;
}

export interface UnsettledMonth {
  year: number;
  month: number;
}

/** Borrador de gasto creado por el atajo de iOS o subiendo una captura. Todo puede venir vacío. */
export interface Draft {
  id: number;
  amount: number | null;
  description: string | null;
  category: string | null;
  date: string | null;
  paymentType: string | null;
  installments: number | null;
  currency: string | null;
  confidence: 'high' | 'low' | null;
  suggestedGroupId: number | null;
  suggestedGroupName: string | null;
  hasImage: boolean;
  createdAt: string;
}

export interface ShortcutTokenStatus {
  connected: boolean;
  prefix: string | null;
  createdAt: string | null;
  lastUsedAt: string | null;
}

/** El token completo solo se devuelve una vez, al emitirlo. */
export interface ShortcutTokenIssued {
  token: string;
  prefix: string;
  createdAt: string;
}
