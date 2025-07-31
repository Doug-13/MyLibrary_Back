export declare class CreateBooksDTO {
    readonly book_id: string;
    readonly title: string;
    readonly author: string;
    readonly isbn?: string;
    readonly publisher?: string;
    readonly publishedDate: string;
    readonly genre?: string;
    readonly description?: string;
    readonly status: string;
    readonly rating?: number;
    readonly owner_id: string;
    readonly visibility: string;
    readonly image_url?: string;
    readonly page_count?: number;
    readonly categories?: string[];
    readonly language?: string;
    readonly edition?: string;
    currentPage?: number;
}
