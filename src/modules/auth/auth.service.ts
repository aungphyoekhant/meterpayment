import { BadRequestException, Injectable } from '@nestjs/common';
import { RegisterDto } from './dto/register-dto';
import { PrismaService } from 'src/common/prisma/prisma.service';
import * as bcrypt from 'bcrypt';
import { LoginDto } from './dto/login-dto';
import { JwtService } from '@nestjs/jwt';
import { ConfigService } from '@nestjs/config';
import { LoginResponseDto } from './dto/login-response.dto';
import { RegisterResponseDto } from './dto/register-response.dto';


@Injectable()
export class AuthService {
    constructor(
        private readonly prisma : PrismaService,
        private readonly jwtService : JwtService,
        private readonly configService : ConfigService,

    ){}

    async register(dto : RegisterDto): Promise<RegisterResponseDto>{
        
        const existingUser = await this.prisma.user.findUnique({
            where : {
                email : dto.email
            }
        });

        if(existingUser){
            throw new BadRequestException('User already exists');
        }

        const hashedPassword = await bcrypt.hash(dto.password, 10);

        const newUser = await this.prisma.user.create({
            data : {
                name : dto.name,
                email : dto.email,
                phone : dto.phone,
                password : hashedPassword,
            },
            // Never expose the password hash or the refresh token.
            select : {
                id : true,
                name : true,
                email : true,
                phone : true,
                role : true,
                status : true,
                createdAt : true,
                updatedAt : true,
            },
        })

        return {
            data : newUser,
        }

    }

    async login(dto : LoginDto): Promise<LoginResponseDto>{
        const user = await this.prisma.user.findUnique({
            where : {
                email : dto.email,
            }
        })

        if(!user){
            throw new BadRequestException('Invalid email or password');
        }

        if(!user.password){
            throw new BadRequestException
        }

        const isPasswordCorrect = await bcrypt.compare(
            dto.password, 
            user.password
        );

        if(!isPasswordCorrect){
            throw new BadRequestException('Invalid email or password');
        }

        const payload = {
            sub : user.id,
            email : user.email,
            role : user.role,
        }

        const accesToken = await this.jwtService.signAsync(
            payload,
            {
                secret: this.configService.get<string>(
                    'JWT_ACCESS_SECRET',
                ),
                
                expiresIn: '1d',
            }
        )

        const refreshToken = await this.jwtService.signAsync(
            {
                sub : user.id,
            },
            {
                secret: this.configService.getOrThrow<string>(
                    'JWT_REFRESH_SECRET'
                ),

                expiresIn:
                    this.configService.get<string>(
                        'JWT_REFRESH_EXPIRATION',
                        '7d'
                    ) as any,
            }
        );

        await this.prisma.user.update({
            where: { id: user.id },
            data: { refreshToken: refreshToken },
        });

        return {
                data : {
                    access_token: accesToken, 
                    refresh_token: refreshToken, 
                    user: {
                    id: user.id,
                    email: user.email,
                    role: user.role,
                }
                }
        };
    }
}
