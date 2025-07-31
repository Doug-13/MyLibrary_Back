import { Document } from 'mongoose';
export type LoanDocument = Loan & Document;
export declare class Loan {
    idBook: string;
    borrowerName: string;
    loanDate: Date;
    returnDate: Date;
    status: string;
}
export declare const LoanSchema: import("mongoose").Schema<Loan, import("mongoose").Model<Loan, any, any, any, Document<unknown, any, Loan, any> & Loan & {
    _id: import("mongoose").Types.ObjectId;
} & {
    __v: number;
}, any>, {}, {}, {}, {}, import("mongoose").DefaultSchemaOptions, Loan, Document<unknown, {}, import("mongoose").FlatRecord<Loan>, {}> & import("mongoose").FlatRecord<Loan> & {
    _id: import("mongoose").Types.ObjectId;
} & {
    __v: number;
}>;
