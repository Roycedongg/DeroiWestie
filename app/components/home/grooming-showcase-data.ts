export type LocalizedText = {
  zh: string;
  en: string;
};

export type GroomingShowcaseItem = {
  id: string;
  posterSrc: string;
  previewSrc?: string;
  fullSrc?: string;
  title: LocalizedText;
  alt: LocalizedText;
  desktop: {
    left: string;
    top: string;
    width: string;
    aspectRatio: string;
    rotation: number;
    enterX: number;
    enterY: number;
  };
};

export const groomingShowcaseItems: GroomingShowcaseItem[] = [
  {
    id: "scissor-shaping",
    posterSrc: "/home/grooming-showcase/poster-01.webp",
    previewSrc: "/home/grooming-showcase/preview-01.mp4",
    fullSrc: "/home/grooming-showcase/full-01.mp4",
    title: { zh: "贵宾全身手剪", en: "Poodle Hand Scissoring" },
    alt: {
      zh: "美容师用剪刀修整头部轮廓",
      en: "A groomer shaping the head with scissors",
    },
    desktop: {
      left: "5%",
      top: "8%",
      width: "21%",
      aspectRatio: "4 / 5",
      rotation: -3.2,
      enterX: -180,
      enterY: -110,
    },
  },
  {
    id: "facial-detailing",
    posterSrc: "/home/grooming-showcase/poster-02.webp",
    previewSrc: "/home/grooming-showcase/preview-02.mp4",
    fullSrc: "/home/grooming-showcase/full-02.mp4",
    title: { zh: "贵宾泰迪熊", en: "Poodle Teddy Bear" },
    alt: {
      zh: "美容师细修脸部与耳侧轮廓",
      en: "A groomer refining the face and ear outline",
    },
    desktop: {
      left: "72%",
      top: "6%",
      width: "22%",
      aspectRatio: "4 / 5",
      rotation: 2.8,
      enterX: 190,
      enterY: -120,
    },
  },
  {
    id: "coat-shaping",
    posterSrc: "/home/grooming-showcase/poster-03.webp",
    previewSrc: "/home/grooming-showcase/preview-03.mp4",
    fullSrc: "/home/grooming-showcase/full-03.mp4",
    title: { zh: "西高地拔毛", en: "Hand Stripping" },
    alt: {
      zh: "美容师根据毛量修整整体轮廓",
      en: "A groomer shaping the overall outline according to coat volume",
    },
    desktop: {
      left: "1.5%",
      top: "57%",
      width: "25%",
      aspectRatio: "5 / 4",
      rotation: 2.2,
      enterX: -210,
      enterY: 90,
    },
  },
  {
    id: "rounded-styling",
    posterSrc: "/home/grooming-showcase/poster-04.webp",
    previewSrc: "/home/grooming-showcase/preview-04.mp4",
    fullSrc: "/home/grooming-showcase/full-04.mp4",
    title: { zh: "比熊小羊装", en: "Bichion Sheep Look" },
    alt: {
      zh: "美容师完成圆润的头部造型",
      en: "A groomer completing a rounded head shape",
    },
    desktop: {
      left: "75%",
      top: "56%",
      width: "23%",
      aspectRatio: "4 / 5",
      rotation: -2.4,
      enterX: 220,
      enterY: 100,
    },
  },
  {
    id: "full-grooming",
    posterSrc: "/home/grooming-showcase/poster-05.webp",
    previewSrc: "/home/grooming-showcase/preview-05.mp4",
    fullSrc: "/home/grooming-showcase/full-05.mp4",
    title: { zh: "澳拉贵全剪造型", en: "AusLabro Doodle Full grooming" },
    alt: {
      zh: "美容师进行全身剪刀造型",
      en: "A groomer completing a full scissor groom",
    },
    desktop: {
      left: "28%",
      top: "2%",
      width: "17%",
      aspectRatio: "4 / 5",
      rotation: 1.8,
      enterX: -40,
      enterY: -190,
    },
  },
  {
    id: "coat-preparation",
    posterSrc: "/home/grooming-showcase/poster-06.webp",
    previewSrc: "/home/grooming-showcase/preview-06.mp4",
    fullSrc: "/home/grooming-showcase/full-06.mp4",
    title: { zh: "西施梳理准备", en: "Shiczu Coat preparation" },
    alt: {
      zh: "美容师在造型前梳理并检查被毛",
      en: "A groomer brushing and assessing the coat before styling",
    },
    desktop: {
      left: "55%",
      top: "67%",
      width: "17%",
      aspectRatio: "4 / 5",
      rotation: 3.4,
      enterX: 60,
      enterY: 200,
    },
  },
];
