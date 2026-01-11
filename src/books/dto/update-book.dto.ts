import { PartialType } from '@nestjs/mapped-types';
import { CreateBooksDTO } from './books.dto';

export class UpdateBookDto extends PartialType(CreateBooksDTO) {}
