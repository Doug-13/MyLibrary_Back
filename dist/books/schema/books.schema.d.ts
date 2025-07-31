import { Document } from 'mongoose';
export type BookDocument = Book & Document;
export declare class Book {
    book_id: string;
    title: string;
    author: string;
    isbn: string;
    publisher: string;
    publishedDate: string;
    genre: string;
    description: string;
    status: string;
    rating: number;
    owner_id: string;
    visibility: string;
    image_url: string;
    page_count: number;
    language: string;
    edition: string;
    currentPage?: number;
    categories: string[];
}
export declare const BookSchema: import("mongoose").Schema<Book, import("mongoose").Model<Book, any, any, any, Document<unknown, any, Book, any> & Book & {
    _id: import("mongoose").Types.ObjectId;
} & {
    __v: number;
}, any>, {}, {}, {}, {}, import("mongoose").DefaultSchemaOptions, Book, Document<unknown, {}, import("mongoose").FlatRecord<Book>, {}> & import("mongoose").FlatRecord<Book> & {
    _id: import("mongoose").Types.ObjectId;
} & {
    __v: number;
}>;
