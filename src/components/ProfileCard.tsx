import ResilientImage from "@/components/ResilientImage";
import { Card, CardContent } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { motion } from "framer-motion";

export interface ProfileCardProps {
  name: string;
  title: string;
  photo: string;
  bio?: string;
  linkedin?: string;
  expertise?: string;
}

export const ProfileCard = ({
  name,
  title,
  photo,
  bio,
  linkedin,
  expertise,
}: ProfileCardProps) => {
  return (
    <motion.div
      initial={{ opacity: 0, scale: 0.95 }}
      whileInView={{ opacity: 1, scale: 1 }}
      transition={{ duration: 0.5 }}
      viewport={{ once: true }}
    >
      <Card className="overflow-hidden hover:scale-105 transition-transform bg-card/50 backdrop-blur-sm border-primary/30">
        <div className="aspect-square overflow-hidden">
          <ResilientImage
            src={photo}
            alt={name}
            className="w-full h-full object-cover"
          />
        </div>
        <CardContent className="p-6 text-center">
          <h3 className="text-xl font-bold mb-2">{name}</h3>
          {expertise && <Badge className="mb-3">{expertise}</Badge>}
          <p className="text-muted-foreground mb-3">{title}</p>
          {bio && <p className="text-sm text-muted-foreground mb-4">{bio}</p>}
          {linkedin && (
            <a
              href={linkedin}
              target="_blank"
              rel="noopener noreferrer"
              className="text-primary hover:underline text-sm"
            >
              LinkedIn Profile
            </a>
          )}
        </CardContent>
      </Card>
    </motion.div>
  );
};

export default ProfileCard;
